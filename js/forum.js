const FORUM_API = '/api';

// ── Text safety ─────────────────────────────────────────────
// The server stores names and comments already HTML-escaped (htmlspecialchars, ENT_QUOTES),
// but older rows may hold raw text. forumText() decodes the five entities PHP produces and
// escapes the result again, so both kinds of row render as plain text and nothing is
// double-escaped. Same escaper as js/app.js, repeated here so this file stands alone.
function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function decodeStoredText(s) {
  const map = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#039;': "'", '&amp;': '&' };
  return String(s == null ? '' : s).replace(/&(?:lt|gt|quot|#039|amp);/g, m => map[m]);
}

function forumText(s) { return escapeHtml(decodeStoredText(s)); }

// Status line under one comment. textContent only, so server text can never become markup.
function setCommentStatus(id, text) {
  const el = document.getElementById(`comment-status-${id}`);
  if (el) el.textContent = text || '';
}

// Status line next to the Post button. textContent only.
function showFormMsg(text, color) {
  const msg = document.getElementById('cf-msg');
  if (!msg) return;
  msg.textContent = text || '';
  msg.style.color = color || 'var(--text-muted)';
}

// POST JSON to an api endpoint and return the parsed reply. Throws an Error with a readable
// message on network failure or a non-JSON reply, so callers need one try/catch.
async function forumPost(endpoint, payload) {
  let r;
  try {
    r = await fetch(`${FORUM_API}/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (e) {
    throw new Error('Network error. Check your connection and try again.');
  }
  let res = null;
  try { res = await r.json(); } catch (e) { /* not JSON */ }
  if (!res || typeof res !== 'object') {
    throw new Error(`The server sent an unexpected reply (HTTP ${r.status}). Try again later.`);
  }
  return res;
}

function initForum(container, chId) {
  container.innerHTML = `
    <div class="comment-form">
      <h4><i data-lucide="message-circle" style="width:18px;height:18px;display:inline;vertical-align:middle;"></i> Join the Discussion</h4>
      <div style="display:flex;gap:.75rem;flex-wrap:wrap;">
        <input id="cf-name" type="text" placeholder="Your name (optional)" style="flex:1;min-width:140px;padding:.65rem 1rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;color:var(--text);font-size:.9rem;">
        <input id="cf-email" type="email" placeholder="Email (optional, never shown)" style="flex:1;min-width:180px;padding:.65rem 1rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;color:var(--text);font-size:.9rem;">
      </div>
      <textarea id="cf-text" placeholder="Share your thoughts, ask a question, or help others..." rows="4" style="width:100%;margin-top:.75rem;padding:.75rem 1rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;color:var(--text);font-size:.9rem;resize:vertical;box-sizing:border-box;"></textarea>
      <div style="display:flex;align-items:center;gap:1rem;margin-top:.75rem;">
        <button id="cf-submit" style="padding:.6rem 1.5rem;background:var(--accent);color:#0f172a;border:none;border-radius:8px;font-weight:600;cursor:pointer;font-size:.9rem;">Post Comment</button>
        <span id="cf-msg" role="status" style="font-size:.85rem;"></span>
      </div>
    </div>
    <div id="cf-list" style="margin-top:1.5rem;"></div>
  `;
  lucide.createIcons();
  loadComments(chId);
  document.getElementById('cf-submit').addEventListener('click', () => postComment(chId));
  document.getElementById('cf-text').addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) postComment(chId);
  });
}

function getTokens() {
  try {
    const t = JSON.parse(localStorage.getItem('bsl_comment_tokens') || '{}');
    return (t && typeof t === 'object') ? t : {};
  } catch (e) {
    return {}; // storage blocked or corrupted: behave as if no comments are yours
  }
}

function saveToken(id, token) {
  const tokens = getTokens();
  tokens[id] = token;
  try { localStorage.setItem('bsl_comment_tokens', JSON.stringify(tokens)); } catch (e) { /* storage blocked */ }
}

function loadComments(chId) {
  const list = document.getElementById('cf-list');
  if (!list) return;
  // chId goes into inline onclick handlers below: JSON-encode, then HTML-escape for the attribute.
  const chArg = escapeHtml(JSON.stringify(String(chId)));
  list.innerHTML = '<p style="color:var(--text-muted);font-size:.85rem;">Loading comments...</p>';
  fetch(`${FORUM_API}/get_comments.php?chapter=${encodeURIComponent(chId)}`)
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(comments => {
      if (!Array.isArray(comments)) throw new Error('Unexpected reply');
      if (!comments.length) {
        list.innerHTML = '<p style="color:var(--text-muted);font-size:.85rem;">No comments yet. Be the first!</p>';
        return;
      }
      const tokens = getTokens();
      list.innerHTML = comments.map(c => {
        const id = Number(c.id) || 0;
        const isOwner = !!tokens[id];
        const nm = decodeStoredText(c.name) || 'Anonymous';
        const initial = escapeHtml((Array.from(nm)[0] || '?').toUpperCase());
        const edited = c.updated_at !== c.created_at
          ? `<span style="font-size:.72rem;color:var(--text-muted);margin-left:.5rem;">(edited)</span>` : '';
        const actions = isOwner ? `
          <div style="margin-top:.5rem;display:flex;gap:.75rem;">
            <button onclick="editComment(${id},${chArg})" style="font-size:.78rem;background:none;border:none;color:var(--accent);cursor:pointer;padding:0;">Edit</button>
            <button onclick="deleteComment(${id},${chArg})" style="font-size:.78rem;background:none;border:none;color:var(--red);cursor:pointer;padding:0;">Delete</button>
          </div>` : '';
        return `
          <div id="comment-${id}" style="padding:1rem;background:var(--bg-card);border:1px solid var(--border);border-radius:10px;margin-bottom:.75rem;">
            <div style="display:flex;align-items:center;gap:.75rem;margin-bottom:.5rem;">
              <div style="width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--purple));display:flex;align-items:center;justify-content:center;font-weight:700;color:#0f172a;flex-shrink:0;">${initial}</div>
              <div>
                <div style="font-weight:600;font-size:.9rem;">${escapeHtml(nm)}${edited}</div>
                <div style="font-size:.75rem;color:var(--text-muted);">${escapeHtml(timeAgo(c.created_at))}</div>
              </div>
            </div>
            <p id="comment-text-${id}" style="font-size:.9rem;margin:0;line-height:1.6;">${forumText(c.text)}</p>
            ${actions}
            <div id="comment-status-${id}" role="status" style="font-size:.78rem;margin-top:.4rem;color:var(--red);"></div>
          </div>`;
      }).join('');
    })
    .catch(() => {
      list.innerHTML = '<p style="color:var(--text-muted);font-size:.85rem;">Could not load comments.</p>';
    });
}

async function postComment(chId) {
  const name  = document.getElementById('cf-name').value.trim()  || 'Anonymous';
  const email = document.getElementById('cf-email').value.trim();
  const text  = document.getElementById('cf-text').value.trim();

  if (!text) { showFormMsg('Please write something first.', 'var(--red)'); return; }

  showFormMsg('Posting...', 'var(--text-muted)');
  const submit = document.getElementById('cf-submit');
  if (submit) submit.disabled = true;

  try {
    const res = await forumPost('post_comment.php', { chapter: chId, name, email, text });
    if (res.success) {
      saveToken(res.id, res.token);
      showFormMsg('✓ Posted!', 'var(--green)');
      const t = document.getElementById('cf-text'), n = document.getElementById('cf-name'), m = document.getElementById('cf-email');
      if (t) t.value = '';
      if (n) n.value = '';
      if (m) m.value = '';
      loadComments(chId);
    } else {
      showFormMsg(res.error || 'Something went wrong.', 'var(--red)');
    }
  } catch (e) {
    showFormMsg(e.message || 'Network error. Try again.', 'var(--red)');
  } finally {
    const again = document.getElementById('cf-submit');
    if (again) again.disabled = false;
  }
}

window.editComment = function(id, chId) {
  id = Number(id);
  const p = document.getElementById(`comment-text-${id}`);
  if (!id || !p) return;
  const current = p.textContent; // already decoded plain text, so a re-save does not double-escape
  const chArg = escapeHtml(JSON.stringify(String(chId)));
  p.outerHTML = `
    <textarea id="edit-area-${id}" rows="3" style="width:100%;padding:.65rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;color:var(--text);font-size:.9rem;resize:vertical;box-sizing:border-box;">${escapeHtml(current)}</textarea>
    <div style="display:flex;gap:.75rem;margin-top:.5rem;">
      <button onclick="submitEdit(${id},${chArg})" style="padding:.4rem 1rem;background:var(--accent);color:#0f172a;border:none;border-radius:6px;font-weight:600;cursor:pointer;font-size:.85rem;">Save</button>
      <button onclick="loadComments(${chArg})" style="padding:.4rem 1rem;background:var(--bg-card);border:1px solid var(--border);border-radius:6px;color:var(--text);cursor:pointer;font-size:.85rem;">Cancel</button>
    </div>`;
};

window.submitEdit = async function(id, chId) {
  id = Number(id);
  const area = document.getElementById(`edit-area-${id}`);
  if (!id || !area) return;
  const text  = area.value.trim();
  const token = getTokens()[id];
  if (!text) { setCommentStatus(id, 'Write something before saving.'); return; }
  if (!token) { setCommentStatus(id, 'You can only edit comments posted from this browser.'); return; }

  setCommentStatus(id, 'Saving...');
  try {
    const res = await forumPost('edit_comment.php', { id, token, text });
    if (res.success) { loadComments(chId); return; }
    setCommentStatus(id, res.error || 'Could not save your edit.');
  } catch (e) {
    setCommentStatus(id, e.message || 'Could not save your edit.');
  }
};

window.deleteComment = async function(id, chId) {
  id = Number(id);
  if (!id) return;
  if (!confirm('Delete your comment?')) return;
  const token = getTokens()[id];
  if (!token) { setCommentStatus(id, 'You can only delete comments posted from this browser.'); return; }

  setCommentStatus(id, 'Deleting...');
  try {
    const res = await forumPost('delete_comment.php', { id, token });
    if (res.success) {
      const tokens = getTokens();
      delete tokens[id];
      try { localStorage.setItem('bsl_comment_tokens', JSON.stringify(tokens)); } catch (e) { /* storage blocked */ }
      loadComments(chId);
      return;
    }
    setCommentStatus(id, res.error || 'Could not delete the comment.');
  } catch (e) {
    setCommentStatus(id, e.message || 'Could not delete the comment.');
  }
};

function timeAgo(ts) {
  // MySQL returns 'YYYY-MM-DD HH:MM:SS' in UTC (the api sets time_zone to +00:00).
  const d = new Date(String(ts).replace(' ', 'T') + 'Z');
  if (isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + 'm ago';
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + 'h ago';
  return d.toLocaleDateString(undefined, { day:'numeric', month:'short', year:'numeric' });
}
