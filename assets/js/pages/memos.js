(function () {
  'use strict';

  const searchInput = document.getElementById('memos-search-input');
  const searchClear = document.getElementById('memos-search-clear');
  const tagButtons = document.querySelectorAll('.memos-tag-btn');
  const totalCountEl = document.getElementById('total-count');
  const noResult = document.getElementById('memos-no-result');
  const lightbox = document.getElementById('memos-lightbox');
  const lightboxImg = document.getElementById('memos-lightbox-img');

  let currentTag = 'all';
  let currentQuery = '';

  function getCards() {
    return document.querySelectorAll('.memo-card');
  }

  function updateDisplay() {
    let visibleCount = 0;
    const query = currentQuery.toLowerCase().trim();
    const cards = getCards();

    cards.forEach((card) => {
      const cardTags = (card.getAttribute('data-tags') || '').split(',');
      const searchData = (card.getAttribute('data-search') || '').toLowerCase();
      const matchTag = currentTag === 'all' || cardTags.includes(currentTag);
      const matchSearch = !query || searchData.includes(query);

      if (matchTag && matchSearch) {
        card.style.display = 'block';
        visibleCount++;
      } else {
        card.style.display = 'none';
      }
    });

    if (noResult) noResult.style.display = visibleCount === 0 ? 'block' : 'none';
    if (totalCountEl) totalCountEl.textContent = visibleCount;
  }

  tagButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      tagButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentTag = btn.getAttribute('data-tag');
      updateDisplay();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      currentQuery = e.target.value;
      if (searchClear) searchClear.style.display = currentQuery ? 'block' : 'none';
      if (currentQuery && currentTag !== 'all') {
        currentTag = 'all';
        tagButtons.forEach((b) => b.classList.toggle('active', b.getAttribute('data-tag') === 'all'));
      }
      updateDisplay();
    });
  }

  if (searchClear) {
    searchClear.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      currentQuery = '';
      searchClear.style.display = 'none';
      updateDisplay();
      if (searchInput) searchInput.focus();
    });
  }

  window.filterByTag = function (tag) {
    tagButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tag') === tag);
    });
    currentTag = tag;
    updateDisplay();
    const toolbar = document.querySelector('.memos-toolbar');
    if (toolbar) window.scrollTo({ top: toolbar.offsetTop - 80, behavior: 'smooth' });
  };

  window.resetFilters = function () {
    currentTag = 'all';
    currentQuery = '';
    if (searchInput) searchInput.value = '';
    if (searchClear) searchClear.style.display = 'none';
    tagButtons.forEach((b) => b.classList.toggle('active', b.getAttribute('data-tag') === 'all'));
    updateDisplay();
  };

  function showToast(msg) {
    const toast = document.getElementById('memos-toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2800);
  }
  window.showToast = showToast;

  window.copyMemoText = function (id) {
    const card = document.getElementById(id);
    if (!card) return;
    const content = card.querySelector('.memo-card__content');
    const source = card.querySelector('.memo-source-card');
    let text = content ? content.innerText.trim() : '';
    if (source) text += '\n\n' + source.innerText.trim();

    navigator.clipboard.writeText(text).then(() => {
      showToast('已复制内容到剪贴板');
    }).catch(() => {
      showToast('复制失败，请手动复制');
    });
  };

  window.copyMemoLink = function (id) {
    const url = window.location.origin + window.location.pathname + '#' + id;
    navigator.clipboard.writeText(url).then(() => {
      showToast('已复制微语直达链接');
    });
  };

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.style.display = 'none';
    document.body.style.overflow = '';
  }

  window.openLightbox = function (src) {
    if (lightbox && lightboxImg) {
      lightboxImg.src = src;
      lightbox.style.display = 'flex';
      document.body.style.overflow = 'hidden';
    }
  };

  window.closeLightbox = function (e) {
    if (!lightbox) return;
    if (e.target.id === 'memos-lightbox' || e.target.classList.contains('memos-lightbox__close') || e.target.id === 'memos-lightbox-img') {
      closeLightbox();
    }
  };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lightbox && lightbox.style.display === 'flex') {
      closeLightbox();
    }
  });

  if (window.location.hash) {
    const targetId = window.location.hash.substring(1);
    const targetCard = document.getElementById(targetId);
    if (targetCard) {
      setTimeout(() => {
        targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        targetCard.classList.add('memo-card--highlight');
        setTimeout(() => targetCard.classList.remove('memo-card--highlight'), 2000);
      }, 300);
    }
  }

  // ==================== 在线发布（仅 enableOnlinePublish 开启时渲染 DOM） ====================
  const publishModal = document.getElementById('memos-publish-modal');
  const authModal = document.getElementById('memos-auth-modal');
  if (!publishModal || !authModal) return;

  const DEFAULT_REPO = 'feiyushaw/feiyushaw.github.io';
  const DEFAULT_BRANCH = 'master';
  const STORAGE_KEY = 'memos_auth_config';
  const SESSION_KEY = 'memos_session_auth';
  let cachedVault = null;

  async function encryptTokenWithPassword(token, password, repo, branch) {
    const enc = new TextEncoder();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt']
    );
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(token));
    return {
      v: 1,
      initialized: true,
      repo: repo || DEFAULT_REPO,
      branch: branch || DEFAULT_BRANCH,
      salt: btoa(String.fromCharCode(...salt)),
      iv: btoa(String.fromCharCode(...iv)),
      data: btoa(String.fromCharCode(...new Uint8Array(encrypted)))
    };
  }

  async function decryptTokenWithPassword(vault, password) {
    if (!vault || !vault.initialized || !vault.data) {
      throw new Error('云端密码保险箱尚未初始化，请先点击「⚙️ 初始化密码保险箱」绑定一次 GitHub Token。');
    }
    try {
      const enc = new TextEncoder();
      const dec = new TextDecoder();
      const salt = Uint8Array.from(atob(vault.salt), (c) => c.charCodeAt(0));
      const iv = Uint8Array.from(atob(vault.iv), (c) => c.charCodeAt(0));
      const data = Uint8Array.from(atob(vault.data), (c) => c.charCodeAt(0));
      const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['decrypt']
      );
      const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
      return dec.decode(decrypted);
    } catch (e) {
      throw new Error('发布密码错误，请检查后重试');
    }
  }

  async function fetchCloudVault() {
    if (cachedVault && cachedVault.initialized) return cachedVault;
    const urls = [
      `https://raw.githubusercontent.com/${DEFAULT_REPO}/${DEFAULT_BRANCH}/static/memos-vault.json?t=${Date.now()}`,
      `/memos-vault.json?t=${Date.now()}`
    ];
    for (const url of urls) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (json && json.initialized) {
            cachedVault = json;
            return json;
          }
          if (!cachedVault) cachedVault = json;
        }
      } catch (e) {}
    }
    return cachedVault;
  }

  function getActiveAuth() {
    try {
      const local = localStorage.getItem(STORAGE_KEY);
      if (local) {
        const parsed = JSON.parse(local);
        if (parsed && parsed.token) return parsed;
      }
      const session = sessionStorage.getItem(SESSION_KEY);
      if (session) {
        const parsed = JSON.parse(session);
        if (parsed && parsed.token) return parsed;
      }
    } catch (e) {}
    return null;
  }

  function saveActiveAuth(cfg, remember) {
    if (remember) localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    else sessionStorage.setItem(SESSION_KEY, JSON.stringify(cfg));
    refreshAuthUI();
  }

  function refreshAuthUI() {
    const auth = getActiveAuth();
    const unlockedEl = document.getElementById('quick-auth-unlocked');
    const lockedEl = document.getElementById('quick-auth-locked');
    const statusText = document.getElementById('auth-status-btn-text');
    if (auth && auth.token) {
      if (unlockedEl) unlockedEl.style.display = 'flex';
      if (lockedEl) lockedEl.style.display = 'none';
      if (statusText) statusText.textContent = '已解锁';
    } else {
      if (unlockedEl) unlockedEl.style.display = 'none';
      if (lockedEl) lockedEl.style.display = 'flex';
      if (statusText) statusText.textContent = '密码设置';
    }
  }

  async function ensureUnlockedToken(passwordFromInput, rememberDevice) {
    const existing = getActiveAuth();
    if (existing && existing.token) return existing;
    const pwd = (passwordFromInput || '').trim();
    if (!pwd) throw new Error('请输入发布密码');
    const vault = await fetchCloudVault();
    const token = await decryptTokenWithPassword(vault, pwd);
    const cfg = { repo: vault.repo || DEFAULT_REPO, branch: vault.branch || DEFAULT_BRANCH, token: token };
    saveActiveAuth(cfg, rememberDevice);
    return cfg;
  }

  window.lockSession = function () {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    refreshAuthUI();
    showToast('已锁定本机发布权限');
  };

  function detectDeviceName() {
    const ua = navigator.userAgent;
    if (/iPhone/i.test(ua)) return 'iPhone';
    if (/iPad/i.test(ua)) return 'iPad';
    if (/Macintosh|Mac OS/i.test(ua)) return 'Mac';
    if (/Android/i.test(ua)) return 'Android';
    if (/Windows/i.test(ua)) return 'Windows';
    return 'Web';
  }

  function formatNow() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
  }

  window.openPublishModal = function () {
    document.getElementById('memos-publish-form').reset();
    document.getElementById('memo-edit-id').value = '';
    document.getElementById('memo-edit-date').value = '';
    document.getElementById('memos-publish-modal-title').textContent = '发布新微语 / 书摘';
    document.getElementById('memos-btn-submit-text').textContent = '立即发布';
    document.getElementById('memo-input-device').value = detectDeviceName();
    refreshAuthUI();
    publishModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    setTimeout(() => document.getElementById('memo-input-content')?.focus(), 80);
  };

  window.openEditMemoModal = function (id) {
    const card = document.getElementById(id);
    if (!card) return;
    document.getElementById('memo-edit-id').value = id;
    document.getElementById('memo-edit-date').value = card.getAttribute('data-date') || formatNow();
    document.getElementById('memo-input-content').value = (card.getAttribute('data-raw-content') || '').trim();
    document.getElementById('memo-input-source').value = card.getAttribute('data-source') || '';
    document.getElementById('memo-input-author').value = card.getAttribute('data-author') || '';
    document.getElementById('memo-input-tags').value = card.getAttribute('data-tags') || '';
    document.getElementById('memo-input-device').value = card.getAttribute('data-device') || detectDeviceName();
    document.getElementById('memo-input-images').value = card.getAttribute('data-images') || '';
    document.getElementById('memo-input-pinned').checked = card.getAttribute('data-pinned') === 'true';
    document.getElementById('memos-publish-modal-title').textContent = '编辑微语 / 书摘';
    document.getElementById('memos-btn-submit-text').textContent = '保存修改';
    refreshAuthUI();
    publishModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    setTimeout(() => document.getElementById('memo-input-content')?.focus(), 80);
  };

  window.closePublishModal = function () {
    publishModal.style.display = 'none';
    document.body.style.overflow = '';
  };

  window.switchVaultTab = function (tab) {
    const isSetup = tab === 'setup';
    document.getElementById('tab-btn-unlock').classList.toggle('active', !isSetup);
    document.getElementById('tab-btn-setup').classList.toggle('active', isSetup);
    document.getElementById('memos-unlock-form').style.display = isSetup ? 'none' : 'block';
    document.getElementById('memos-setup-form').style.display = isSetup ? 'block' : 'none';
  };

  window.openAuthModal = async function (defaultTab) {
    authModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    if (defaultTab) {
      switchVaultTab(defaultTab);
    } else {
      const vault = await fetchCloudVault();
      switchVaultTab(vault && vault.initialized ? 'unlock' : 'setup');
    }
  };

  window.closeAuthModal = function () {
    authModal.style.display = 'none';
    document.body.style.overflow = '';
  };

  window.closeModalOnBackdrop = function (e, modalId) {
    if (e.target.id === modalId) {
      document.getElementById(modalId).style.display = 'none';
      document.body.style.overflow = '';
    }
  };

  window.handlePasswordUnlock = async function (e) {
    e.preventDefault();
    const pwd = document.getElementById('unlock-password').value.trim();
    const remember = document.getElementById('unlock-remember').checked;
    const btn = document.getElementById('btn-unlock-submit');
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = '解密验证中...';
    try {
      await ensureUnlockedToken(pwd, remember);
      document.getElementById('unlock-password').value = '';
      showToast('🎉 密码验证通过，已解锁发布与编辑权限！');
      closeAuthModal();
    } catch (err) {
      alert(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
    }
  };

  window.handleVaultSetup = async function (e) {
    e.preventDefault();
    const password = document.getElementById('setup-password').value.trim();
    const token = document.getElementById('setup-token').value.trim();
    const repo = document.getElementById('setup-repo').value.trim() || DEFAULT_REPO;
    const branch = document.getElementById('setup-branch').value.trim() || DEFAULT_BRANCH;
    if (password.length < 4) {
      alert('请设定至少 4 位以上的发布密码');
      return;
    }
    const btn = document.getElementById('btn-setup-submit');
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = '正在加密并同步到 GitHub...';
    try {
      const vaultObj = await encryptTokenWithPassword(token, password, repo, branch);
      const vaultJsonStr = JSON.stringify(vaultObj, null, 2) + '\n';
      const vaultPath = 'static/memos-vault.json';
      const apiUrl = `https://api.github.com/repos/${repo}/contents/${vaultPath}`;
      const getRes = await fetch(`${apiUrl}?ref=${branch}`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/vnd.github.v3+json' }
      });
      let sha;
      if (getRes.status === 200) {
        const fileData = await getRes.json();
        sha = fileData.sha;
      } else if (getRes.status !== 404) {
        throw new Error(`GitHub Token 验证失败 (${getRes.status})，请检查 Token 是否具备 Contents 读写权限。`);
      }
      const putPayload = {
        message: 'chore(memos): update encrypted password vault',
        content: btoa(unescape(encodeURIComponent(vaultJsonStr))),
        branch: branch
      };
      if (sha) putPayload.sha = sha;
      const putRes = await fetch(apiUrl, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/vnd.github.v3+json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(putPayload)
      });
      if (!putRes.ok) {
        const errData = await putRes.json();
        throw new Error(`上传加密保险箱失败: ${errData.message || putRes.statusText}`);
      }
      cachedVault = vaultObj;
      saveActiveAuth({ repo, branch, token }, true);
      document.getElementById('setup-token').value = '';
      document.getElementById('setup-password').value = '';
      showToast('🎉 云端密码保险箱创建成功！');
      closeAuthModal();
    } catch (err) {
      alert(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
    }
  };

  window.clearAuthCredentials = function () {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    refreshAuthUI();
    showToast('已清除本设备保存的解锁状态');
    closeAuthModal();
  };

  function generateId() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `memo-${y}${m}${d}-${rand}`;
  }

  function buildYamlEntry(item) {
    let entry = `\n- id: "${item.id}"\n  date: "${item.date}"\n`;
    if (item.pinned) entry += '  pinned: true\n';
    const lines = item.content.split('\n');
    if (lines.length > 1) {
      entry += '  content: |\n';
      lines.forEach((l) => { entry += `    ${l}\n`; });
    } else {
      entry += `  content: "${item.content.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"\n`;
    }
    if (item.source) entry += `  source: "${item.source.replace(/"/g, '\\"')}"\n`;
    if (item.author) entry += `  author: "${item.author.replace(/"/g, '\\"')}"\n`;
    if (item.device) entry += `  device: "${item.device.replace(/"/g, '\\"')}"\n`;
    if (item.tags && item.tags.length > 0) {
      entry += `  tags: [${item.tags.map((t) => `"${t}"`).join(', ')}]\n`;
    }
    if (item.images && item.images.length > 0) {
      entry += '  images:\n';
      item.images.forEach((img) => { entry += `    - "${img}"\n`; });
    }
    return entry;
  }

  function serializeAllDomCardsToYaml(overrideList) {
    const header = '# ==============================================================================\n# 微语 / 书摘 / 个人推特数据源 (Memos & Quotes)\n# ==============================================================================\n';
    return header + overrideList.map(buildYamlEntry).join('');
  }

  function readAllMemosFromDom() {
    const list = [];
    document.querySelectorAll('.memo-card').forEach((card) => {
      const tagsRaw = card.getAttribute('data-tags') || '';
      const imgsRaw = card.getAttribute('data-images') || '';
      list.push({
        id: card.getAttribute('data-id'),
        date: card.getAttribute('data-date') || '',
        pinned: card.getAttribute('data-pinned') === 'true',
        content: (card.getAttribute('data-raw-content') || '').trim(),
        source: card.getAttribute('data-source') || '',
        author: card.getAttribute('data-author') || '',
        device: card.getAttribute('data-device') || '',
        tags: tagsRaw ? tagsRaw.split(',').filter(Boolean) : [],
        images: imgsRaw ? imgsRaw.split('\n').map((s) => s.trim()).filter(Boolean) : []
      });
    });
    return list;
  }

  async function commitMemosYamlToGitHub(auth, updatedYamlContent, commitMsg) {
    const repo = auth.repo || DEFAULT_REPO;
    const branch = auth.branch || DEFAULT_BRANCH;
    const filePath = 'data/memos.yaml';
    const apiUrl = `https://api.github.com/repos/${repo}/contents/${filePath}`;
    const getRes = await fetch(`${apiUrl}?ref=${branch}`, {
      headers: { 'Authorization': `Bearer ${auth.token}`, 'Accept': 'application/vnd.github.v3+json' }
    });
    let fileSha;
    if (getRes.status === 200) {
      const fileData = await getRes.json();
      fileSha = fileData.sha;
    } else if (getRes.status !== 404) {
      throw new Error(`读取 GitHub 仓库失败 (${getRes.status})，请检查 Token 权限。`);
    }
    const putPayload = {
      message: commitMsg,
      content: btoa(unescape(encodeURIComponent(updatedYamlContent))),
      branch: branch
    };
    if (fileSha) putPayload.sha = fileSha;
    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${auth.token}`,
        'Accept': 'application/vnd.github.v3+json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(putPayload)
    });
    if (!putRes.ok) {
      const errData = await putRes.json();
      throw new Error(`提交失败 (${putRes.status}): ${errData.message || putRes.statusText}`);
    }
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function renderOrUpdateDomCard(data, isEdit) {
    const stream = document.getElementById('memos-stream');
    if (!stream) return;
    let card = document.getElementById(data.id);
    if (!card) {
      card = document.createElement('article');
      card.id = data.id;
    }
    card.className = 'memo-card' + (data.pinned ? ' memo-card--pinned' : '') + ' memo-card--highlight';
    card.setAttribute('data-id', data.id);
    card.setAttribute('data-date', data.date);
    card.setAttribute('data-pinned', data.pinned ? 'true' : 'false');
    card.setAttribute('data-raw-content', data.content);
    card.setAttribute('data-source', data.source || '');
    card.setAttribute('data-author', data.author || '');
    card.setAttribute('data-device', data.device || '');
    card.setAttribute('data-tags', (data.tags || []).join(','));
    card.setAttribute('data-images', (data.images || []).join('\n'));
    card.setAttribute('data-search', `${data.content} ${data.source || ''} ${data.author || ''} ${(data.tags || []).join(',')}`);

    let sourceHtml = '';
    if (data.source || data.author) {
      sourceHtml = `
        <div class="memo-source-card">
          <div class="memo-source-card__icon">
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>
          </div>
          <div class="memo-source-card__info">
            <span>——</span>
            ${data.source ? `<span class="memo-source-card__title">${escapeHtml(data.source)}</span>` : ''}
            ${data.author ? `<span class="memo-source-card__author">/ ${escapeHtml(data.author)}</span>` : ''}
          </div>
        </div>
      `;
    }

    const tagsHtml = (data.tags || []).map((t) => `<button type="button" class="memo-tag" onclick="filterByTag('${escapeHtml(t)}')">#${escapeHtml(t)}</button>`).join(' ');

    card.innerHTML = `
      <div class="memo-card__body">
        <header class="memo-card__header">
          <div class="memo-card__meta-left">
            ${data.pinned ? '<span class="memo-badge memo-badge--pinned">置顶</span>' : ''}
            <time class="memo-time" datetime="${escapeHtml(data.date)}">${escapeHtml(data.date)}</time>
          </div>
          <div class="memo-card__meta-right">
            ${data.device ? `<span class="memo-device">${escapeHtml(data.device)}</span>` : ''}
          </div>
        </header>
        <div class="memo-card__content heti">
          ${data.content.split('\n').filter(Boolean).map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
        </div>
        ${sourceHtml}
        <footer class="memo-card__footer">
          <div class="memo-card__tags">${tagsHtml}</div>
          <div class="memo-card__actions">
            <button type="button" class="memo-action-btn" onclick="copyMemoText('${data.id}')"><span>复制</span></button>
            <button type="button" class="memo-action-btn" onclick="copyMemoLink('${data.id}')"><span>链接</span></button>
            <button type="button" class="memo-action-btn" onclick="openEditMemoModal('${data.id}')"><span>编辑</span></button>
            <button type="button" class="memo-action-btn memo-action-btn--danger" onclick="handleDeleteMemo('${data.id}')"><span>删除</span></button>
          </div>
        </footer>
      </div>
    `;

    if (!isEdit) stream.insertBefore(card, stream.firstChild);
    updateDisplay();
  }

  window.handlePublishSubmit = async function (e) {
    e.preventDefault();
    const editId = document.getElementById('memo-edit-id').value.trim();
    const editDate = document.getElementById('memo-edit-date').value.trim();
    const content = document.getElementById('memo-input-content').value.trim();
    const source = document.getElementById('memo-input-source').value.trim();
    const author = document.getElementById('memo-input-author').value.trim();
    const tagsStr = document.getElementById('memo-input-tags').value.trim();
    const device = document.getElementById('memo-input-device').value.trim();
    const imagesStr = document.getElementById('memo-input-images').value.trim();
    const pinned = document.getElementById('memo-input-pinned').checked;
    const quickPwd = document.getElementById('memo-quick-password')?.value || '';
    const rememberDevice = document.getElementById('memo-remember-device')?.checked ?? true;

    if (!content) {
      alert('请填写微语正文内容');
      return;
    }

    const submitBtn = document.getElementById('memos-btn-submit');
    const submitText = document.getElementById('memos-btn-submit-text');
    const origLabel = submitText.textContent;
    submitBtn.disabled = true;
    submitText.textContent = '正在同步...';

    try {
      const auth = await ensureUnlockedToken(quickPwd, rememberDevice);
      const tags = tagsStr ? tagsStr.split(/[,，\s]+/).filter(Boolean) : [];
      const images = imagesStr ? imagesStr.split('\n').map((s) => s.trim()).filter(Boolean) : [];
      const memoItem = {
        id: editId || generateId(),
        date: editDate || formatNow(),
        pinned: pinned,
        content: content,
        source: source,
        author: author,
        device: device,
        tags: tags,
        images: images
      };
      const allMemos = readAllMemosFromDom();
      if (editId) {
        const idx = allMemos.findIndex((m) => m.id === editId);
        if (idx !== -1) allMemos[idx] = memoItem;
        else allMemos.unshift(memoItem);
      } else {
        allMemos.unshift(memoItem);
      }
      const sortedMemos = [...allMemos.filter((m) => m.pinned), ...allMemos.filter((m) => !m.pinned)];
      const updatedYaml = serializeAllDomCardsToYaml(sortedMemos);
      const commitMsg = editId ? `chore(memos): update memo ${memoItem.id}` : `feat(memos): add new memo ${memoItem.id}`;
      await commitMemosYamlToGitHub(auth, updatedYaml, commitMsg);
      renderOrUpdateDomCard(memoItem, Boolean(editId));
      showToast(editId ? '✨ 修改已保存并同步至 GitHub' : '🎉 发布成功！已同步至 GitHub');
      document.getElementById('memo-quick-password').value = '';
      closePublishModal();
    } catch (err) {
      alert(err.message);
    } finally {
      submitBtn.disabled = false;
      submitText.textContent = origLabel;
    }
  };

  window.handleDeleteMemo = async function (id) {
    const card = document.getElementById(id);
    if (!card) return;
    let auth = getActiveAuth();
    if (!auth || !auth.token) {
      const pwd = prompt('🔑 请输入发布密码以删除此条微语：');
      if (!pwd) return;
      try {
        auth = await ensureUnlockedToken(pwd, true);
      } catch (err) {
        alert(err.message);
        return;
      }
    } else if (!confirm('确定要删除这条微语吗？此操作将直接同步至 GitHub 仓库。')) {
      return;
    }
    try {
      showToast('正在从仓库删除...');
      const remaining = readAllMemosFromDom().filter((m) => m.id !== id);
      const updatedYaml = serializeAllDomCardsToYaml(remaining);
      await commitMemosYamlToGitHub(auth, updatedYaml, `chore(memos): delete memo ${id}`);
      card.style.opacity = '0';
      card.style.transform = 'scale(0.96)';
      setTimeout(() => {
        card.remove();
        updateDisplay();
      }, 220);
      showToast('🗑️ 已删除微语并同步至 GitHub');
    } catch (err) {
      alert(`删除失败: ${err.message}`);
    }
  };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closePublishModal();
      closeAuthModal();
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      openPublishModal();
    }
  });

  refreshAuthUI();
})();
