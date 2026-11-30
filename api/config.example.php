<?php
// BioSkills Lab: server configuration TEMPLATE.
//
// Copy this file to api/config.php ON THE SERVER and replace every placeholder.
// api/config.php is git-ignored: never commit real credentials.
// Every other file in api/ does `require 'config.php'` and calls getDB(), so the
// real config.php must keep defining getDB().

// --- Database (MariaDB / MySQL). Used by getDB() below. -----------------------
define('DB_HOST', 'localhost');
define('DB_NAME', 'your_database_name');
define('DB_USER', 'your_database_user');
define('DB_PASS', 'your_database_password');

// --- Admin page (api/admin.php) ------------------------------------------------
// Required. If this constant is missing or empty, admin.php answers HTTP 503
// ("Admin disabled") and stays off. Choose a long random value (20+ characters).
define('ADMIN_PASSWORD', 'change-me-to-a-long-random-password');

// --- Outgoing mail (api/subscribe.php welcome email) ---------------------------
// Optional. The SMTP password for the contact mailbox. If it is not defined,
// subscribe.php keeps working but the welcome email will not authenticate.
define('SMTP_PASSWORD', 'your_smtp_password');

function getDB() {
  static $pdo = null;
  if ($pdo === null) {
    $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4';
    $pdo = new PDO($dsn, DB_USER, DB_PASS, [
      PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
      PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
      PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
  }
  return $pdo;
}
