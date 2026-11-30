<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: https://bioskillslab.dev');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit; }

require 'config.php';
session_start();

$raw = file_get_contents('php://input');
$data = json_decode($raw, true);
if (!is_array($data)) $data = [];
// Non-string values (arrays, numbers, null) are treated as empty so they get a 400, not a PHP TypeError.
$username     = (isset($data['username'])     && is_string($data['username']))     ? trim($data['username'])     : '';
$display_name = (isset($data['display_name']) && is_string($data['display_name'])) ? trim($data['display_name']) : '';
$password     = (isset($data['password'])     && is_string($data['password']))     ? $data['password']           : '';
$email        = (isset($data['email'])        && is_string($data['email']))        ? trim($data['email'])        : '';

if (!$username || !$display_name || !$password) {
  http_response_code(400); echo json_encode(['error' => 'Username, display name and password are required']); exit;
}
if (!preg_match('/^[a-zA-Z0-9_]{3,30}$/', $username)) {
  http_response_code(400); echo json_encode(['error' => 'Username must be 3-30 characters, letters/numbers/underscore only']); exit;
}
// Display name appears on certificates: 2-60 characters, valid UTF-8, no control characters, no < or >.
if (!mb_check_encoding($display_name, 'UTF-8')
    || mb_strlen($display_name, 'UTF-8') < 2
    || mb_strlen($display_name, 'UTF-8') > 60
    || preg_match('/[\p{Cc}<>]/u', $display_name)) {
  http_response_code(400); echo json_encode(['error' => 'Display name must be 2-60 characters and cannot contain < or > or control characters']); exit;
}
if (strlen($password) < 8) {
  http_response_code(400); echo json_encode(['error' => 'Password must be at least 8 characters']); exit;
}
if ($email && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
  http_response_code(400); echo json_encode(['error' => 'Invalid email']); exit;
}

$db = getDB();
$check = $db->prepare('SELECT id FROM users WHERE username = ?');
$check->execute([$username]);
if ($check->fetch()) {
  http_response_code(409); echo json_encode(['error' => 'Username already taken']); exit;
}

// Generate recovery phrase (5 random words)
$words = ['alpha','bravo','charlie','delta','echo','foxtrot','golf','hotel','india','juliet','kilo','lima','mike','november','oscar','papa','quebec','romeo','sierra','tango','uniform','victor','whiskey','xray','yankee','zulu','genome','sequence','protein','codon','allele','locus','exon','intron','primer','vector','plasmid','operon','helix','strand'];
shuffle($words);
$phrase = implode('-', array_slice($words, 0, 5));

$hash = password_hash($password, PASSWORD_DEFAULT);
$stmt = $db->prepare('INSERT INTO users (username, display_name, password_hash, email, recovery_phrase) VALUES (?, ?, ?, ?, ?)');
$stmt->execute([$username, $display_name, $hash, $email ?: null, $phrase]);
$id = $db->lastInsertId();

$_SESSION['user_id']      = $id;
$_SESSION['username']     = $username;
$_SESSION['display_name'] = $display_name;

echo json_encode(['success' => true, 'username' => $username, 'display_name' => $display_name, 'recovery_phrase' => $phrase]);
