(function () {
  'use strict';

  const albumButtons = document.querySelectorAll('.gallery-album-btn');
  const stream = document.getElementById('gallery-stream');
  const modal = document.getElementById('gallery-modal');
  let currentAlbum = 'all';
  let currentIndex = 0;

  function getCards() {
    return Array.from(document.querySelectorAll('.photo-card'));
  }

  albumButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      albumButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentAlbum = btn.getAttribute('data-album');
      filterPhotos();
    });
  });

  function filterPhotos() {
    const cards = getCards();
    cards.forEach((card) => {
      const album = card.getAttribute('data-album');
      if (currentAlbum === 'all' || album === currentAlbum) {
        card.style.display = '';
      } else {
        card.style.display = 'none';
      }
    });
    const totalEl = document.getElementById('gallery-total-count');
    if (totalEl) totalEl.textContent = `(${cards.length})`;
  }

  window.switchViewMode = function (mode) {
    const btnFeed = document.getElementById('btn-view-feed');
    const btnGrid = document.getElementById('btn-view-grid');
    if (!stream) return;
    if (mode === 'grid') {
      stream.classList.remove('gallery-stream--feed');
      stream.classList.add('gallery-stream--grid');
      if (btnGrid) btnGrid.classList.add('active');
      if (btnFeed) btnFeed.classList.remove('active');
      localStorage.setItem('gallery_view_mode', 'grid');
    } else {
      stream.classList.remove('gallery-stream--grid');
      stream.classList.add('gallery-stream--feed');
      if (btnFeed) btnFeed.classList.add('active');
      if (btnGrid) btnGrid.classList.remove('active');
      localStorage.setItem('gallery_view_mode', 'feed');
    }
  };

  if (localStorage.getItem('gallery_view_mode') === 'grid') {
    switchViewMode('grid');
  }

  window.openPhotoModalById = function (id) {
    const cards = getCards();
    const idx = cards.findIndex((c) => c.getAttribute('data-id') === id);
    if (idx !== -1) {
      currentIndex = idx;
      updateModalContent();
      if (modal) {
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';
      }
    }
  };

  window.openPhotoModal = function (index) {
    currentIndex = index;
    updateModalContent();
    if (modal) {
      modal.style.display = 'flex';
      document.body.style.overflow = 'hidden';
    }
  };

  window.closePhotoModal = function () {
    if (!modal) return;
    modal.style.display = 'none';
    document.body.style.overflow = '';
  };

  window.closePhotoModalOnBackdrop = function (e) {
    if (e.target.id === 'gallery-modal' || e.target.classList.contains('gallery-modal__image-wrapper')) {
      closePhotoModal();
    }
  };

  window.navigatePhoto = function (direction) {
    const cards = getCards();
    if (!cards.length) return;
    currentIndex = (currentIndex + direction + cards.length) % cards.length;
    updateModalContent();
  };

  function updateModalContent() {
    const cards = getCards();
    const card = cards[currentIndex];
    if (!card) return;

    document.getElementById('modal-img').src = card.getAttribute('data-url');
    document.getElementById('modal-title').textContent = card.getAttribute('data-title') || `Photo ${currentIndex + 1}`;
    document.getElementById('modal-counter').textContent = `${currentIndex + 1} / ${cards.length}`;
    document.getElementById('modal-camera').textContent = card.getAttribute('data-camera') || '';
    document.getElementById('modal-lens').textContent = card.getAttribute('data-lens') || '';
    document.getElementById('modal-focal').textContent = card.getAttribute('data-focal') || '';
    document.getElementById('modal-aperture').textContent = card.getAttribute('data-aperture') || '';
    document.getElementById('modal-shutter').textContent = card.getAttribute('data-shutter') || '';
    document.getElementById('modal-iso').textContent = card.getAttribute('data-iso') ? `ISO ${card.getAttribute('data-iso')}` : '';
    document.getElementById('modal-location').textContent = card.getAttribute('data-location') ? `📍 ${card.getAttribute('data-location')}` : '';
    document.getElementById('modal-date').textContent = card.getAttribute('data-date') || '';
  }

  // 移动端灯箱左右滑动切换
  let touchStartX = 0;
  let touchStartY = 0;
  if (modal) {
    modal.addEventListener('touchstart', (e) => {
      if (!e.touches.length) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    modal.addEventListener('touchend', (e) => {
      if (!e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
        navigatePhoto(dx < 0 ? 1 : -1);
      }
    }, { passive: true });
  }

  document.addEventListener('keydown', (e) => {
    if (modal && modal.style.display === 'flex') {
      if (e.key === 'Escape') closePhotoModal();
      else if (e.key === 'ArrowLeft') navigatePhoto(-1);
      else if (e.key === 'ArrowRight') navigatePhoto(1);
    }
  });

  window.copyPhotoLink = function (id) {
    const url = window.location.origin + window.location.pathname + '#' + id;
    navigator.clipboard.writeText(url).then(() => {
      showGalleryToast('已复制照片直达链接');
    });
  };

  function showGalleryToast(msg) {
    const toast = document.getElementById('gallery-toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2500);
  }

  if (window.location.hash) {
    const targetId = window.location.hash.substring(1);
    const targetCard = document.getElementById(targetId);
    if (targetCard) {
      setTimeout(() => {
        targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        targetCard.classList.add('photo-card--highlight');
        setTimeout(() => targetCard.classList.remove('photo-card--highlight'), 2000);
      }, 300);
    }
  }

  // ==================== 在线发布（仅 enableOnlinePublish 开启时渲染 DOM） ====================
  const publishModal = document.getElementById('gallery-publish-modal');
  const authModal = document.getElementById('gallery-auth-modal');
  if (!publishModal || !authModal) return;

  const DEFAULT_REPO = 'feiyushaw/feiyushaw.github.io';
  const DEFAULT_BRANCH = 'master';
  const STORAGE_KEY = 'memos_auth_config';
  const SESSION_KEY = 'memos_session_auth';
  let cachedVault = null;
  let selectedLocalFile = null;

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
      throw new Error('云端密码保险箱尚未初始化，请先点击「⚙️ 密码保险箱设置」绑定一次 GitHub Token。');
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
    refreshGalleryAuthUI();
  }

  window.lockGallerySession = function () {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    refreshGalleryAuthUI();
    showGalleryToast('🔒 已锁定本机发布权限');
  };

  function refreshGalleryAuthUI() {
    const auth = getActiveAuth();
    const unlockedEl = document.getElementById('gallery-quick-unlocked');
    const lockedEl = document.getElementById('gallery-quick-locked');
    const statusText = document.getElementById('gallery-auth-status-text');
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

  function formatExifDataToFields(exif) {
    if (!exif) return false;
    let filledCount = 0;
    if (exif.Model || exif.Make) {
      let make = (exif.Make || '').trim();
      const model = (exif.Model || '').trim();
      if (/fujifilm/i.test(make)) make = 'Fujifilm';
      else if (/sony/i.test(make)) make = 'Sony';
      else if (/canon/i.test(make)) make = 'Canon';
      else if (/nikon/i.test(make)) make = 'Nikon';
      else if (/leica/i.test(make)) make = 'Leica';
      else if (/apple/i.test(make)) make = 'Apple';
      const camStr = model.toLowerCase().startsWith(make.toLowerCase()) ? model : `${make} ${model}`.trim();
      if (camStr) {
        document.getElementById('photo-input-camera').value = camStr;
        filledCount++;
      }
    }
    if (exif.LensModel) {
      document.getElementById('photo-input-lens').value = exif.LensModel.trim();
      filledCount++;
    }
    const fl = exif.FocalLengthIn35mmFormat || exif.FocalLength;
    if (fl) {
      document.getElementById('photo-input-focal').value = `${Math.round(Number(fl))}mm`;
      filledCount++;
    }
    if (exif.FNumber) {
      document.getElementById('photo-input-aperture').value = `f/${Number(exif.FNumber).toFixed(1).replace(/\.0$/, '')}`;
      filledCount++;
    }
    if (exif.ExposureTime) {
      const et = Number(exif.ExposureTime);
      document.getElementById('photo-input-shutter').value = et < 1 ? `1/${Math.round(1 / et)}s` : `${et}s`;
      filledCount++;
    }
    if (exif.ISO) {
      document.getElementById('photo-input-iso').value = String(exif.ISO);
      filledCount++;
    }
    const dt = exif.DateTimeOriginal || exif.CreateDate;
    if (dt instanceof Date && !isNaN(dt)) {
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      document.getElementById('photo-input-date').value = `${y}-${m}-${d}`;
      filledCount++;
    }
    return filledCount > 0;
  }

  window.handleLocalPhotoSelect = async function (e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    selectedLocalFile = file;
    const statusEl = document.getElementById('dropzone-status-text');
    const uploadRow = document.getElementById('upload-binary-row');
    statusEl.textContent = `已选择: ${file.name} (正在解析 EXIF...)`;
    uploadRow.style.display = 'block';

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const urlInput = document.getElementById('photo-input-url');
    if (document.getElementById('photo-upload-to-github').checked) urlInput.value = `/gallery/${safeName}`;
    const titleInput = document.getElementById('photo-input-title');
    if (!titleInput.value) titleInput.value = file.name.replace(/\.[^.]+$/, '');

    try {
      if (window.exifr) {
        const exif = await window.exifr.parse(file, true);
        const ok = formatExifDataToFields(exif);
        statusEl.textContent = ok ? `✅ 已从 ${file.name} 自动提取 EXIF 参数` : `已选择 ${file.name}（未检测到内置 EXIF，请手动补充）`;
      } else {
        statusEl.textContent = `已选择 ${file.name}`;
      }
    } catch (err) {
      statusEl.textContent = `已选择 ${file.name}（EXIF 解析跳过）`;
    }
  };

  window.toggleUploadMode = function () {
    const checked = document.getElementById('photo-upload-to-github').checked;
    const urlInput = document.getElementById('photo-input-url');
    if (checked && selectedLocalFile) {
      const safeName = selectedLocalFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      urlInput.value = `/gallery/${safeName}`;
    } else if (!checked && urlInput.value.startsWith('/gallery/')) {
      urlInput.value = '';
    }
  };

  window.extractExifFromUrl = async function () {
    const url = document.getElementById('photo-input-url').value.trim();
    if (!url) {
      alert('请先填入图片 URL');
      return;
    }
    try {
      showGalleryToast('正在读取远程图片 EXIF...');
      if (window.exifr) {
        const exif = await window.exifr.parse(url, true);
        showGalleryToast(formatExifDataToFields(exif) ? '⚡ 已成功提取 EXIF 参数！' : '该图片未包含 EXIF 元数据');
      }
    } catch (err) {
      alert('无法跨域读取该图床的 EXIF，建议直接点击上方虚线框选择本地原图提取 EXIF。');
    }
  };

  function todayDateStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  window.openPhotoPublishModal = function () {
    selectedLocalFile = null;
    document.getElementById('gallery-publish-form').reset();
    document.getElementById('photo-edit-id').value = '';
    document.getElementById('photo-input-date').value = todayDateStr();
    document.getElementById('photo-input-camera').value = 'Fujifilm X-T5';
    document.getElementById('photo-input-album').value = '17japan';
    document.getElementById('photo-input-album-title').value = '17japan · 日本行记';
    document.getElementById('dropzone-status-text').textContent = '点击或拖拽原图到此处：自动读取 EXIF 参数';
    document.getElementById('upload-binary-row').style.display = 'none';
    document.getElementById('gallery-publish-modal-title').textContent = '发布新摄影作品';
    document.getElementById('gallery-btn-submit-text').textContent = '立即发布';
    refreshGalleryAuthUI();
    publishModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  };

  window.openEditPhotoModal = function (id) {
    const card = document.getElementById(id);
    if (!card) return;
    selectedLocalFile = null;
    document.getElementById('upload-binary-row').style.display = 'none';
    document.getElementById('dropzone-status-text').textContent = '如需重新解析 EXIF 或更换图片，可点击此处选择新照片';
    document.getElementById('photo-edit-id').value = id;
    document.getElementById('photo-input-url').value = card.getAttribute('data-url') || '';
    document.getElementById('photo-input-title').value = card.getAttribute('data-title') || '';
    document.getElementById('photo-input-date').value = card.getAttribute('data-date') || '';
    document.getElementById('photo-input-album').value = card.getAttribute('data-album') || '';
    document.getElementById('photo-input-album-title').value = card.getAttribute('data-album-title') || '';
    document.getElementById('photo-input-camera').value = card.getAttribute('data-camera') || '';
    document.getElementById('photo-input-lens').value = card.getAttribute('data-lens') || '';
    document.getElementById('photo-input-focal').value = card.getAttribute('data-focal') || '';
    document.getElementById('photo-input-aperture').value = card.getAttribute('data-aperture') || '';
    document.getElementById('photo-input-shutter').value = card.getAttribute('data-shutter') || '';
    document.getElementById('photo-input-iso').value = card.getAttribute('data-iso') || '';
    document.getElementById('photo-input-location').value = card.getAttribute('data-location') || '';
    document.getElementById('photo-input-tags').value = card.getAttribute('data-tags') || '';
    document.getElementById('gallery-publish-modal-title').textContent = '编辑摄影作品与 EXIF';
    document.getElementById('gallery-btn-submit-text').textContent = '保存修改';
    refreshGalleryAuthUI();
    publishModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  };

  window.closePhotoPublishModal = function () {
    publishModal.style.display = 'none';
    document.body.style.overflow = '';
  };

  window.switchGalleryVaultTab = function (tab) {
    const isSetup = tab === 'setup';
    document.getElementById('gallery-tab-unlock').classList.toggle('active', !isSetup);
    document.getElementById('gallery-tab-setup').classList.toggle('active', isSetup);
    document.getElementById('gallery-unlock-form').style.display = isSetup ? 'none' : 'block';
    document.getElementById('gallery-setup-form').style.display = isSetup ? 'block' : 'none';
  };

  window.openGalleryAuthModal = async function (defaultTab) {
    authModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    if (defaultTab) {
      switchGalleryVaultTab(defaultTab);
    } else {
      const vault = await fetchCloudVault();
      switchGalleryVaultTab(vault && vault.initialized ? 'unlock' : 'setup');
    }
  };

  window.closeGalleryAuthModal = function () {
    authModal.style.display = 'none';
    document.body.style.overflow = '';
  };

  window.closeGalleryModalOnBackdrop = function (e, modalId) {
    if (e.target.id === modalId) {
      document.getElementById(modalId).style.display = 'none';
      document.body.style.overflow = '';
    }
  };

  window.handleGalleryPasswordUnlock = async function (e) {
    e.preventDefault();
    const pwd = document.getElementById('gallery-unlock-password').value.trim();
    const remember = document.getElementById('gallery-unlock-remember').checked;
    const btn = document.getElementById('btn-gallery-unlock');
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = '验证中...';
    try {
      await ensureUnlockedToken(pwd, remember);
      document.getElementById('gallery-unlock-password').value = '';
      showGalleryToast('🎉 密码验证通过，已解锁发布权限！');
      closeGalleryAuthModal();
    } catch (err) {
      alert(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
    }
  };

  window.handleGalleryVaultSetup = async function (e) {
    e.preventDefault();
    const password = document.getElementById('gallery-setup-password').value.trim();
    const token = document.getElementById('gallery-setup-token').value.trim();
    const repo = document.getElementById('gallery-setup-repo').value.trim() || DEFAULT_REPO;
    const branch = document.getElementById('gallery-setup-branch').value.trim() || DEFAULT_BRANCH;
    if (password.length < 4) {
      alert('请设定至少 4 位以上的发布密码');
      return;
    }
    const btn = document.getElementById('btn-gallery-setup');
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = '正在加密并同步...';
    try {
      const vaultObj = await encryptTokenWithPassword(token, password, repo, branch);
      const vaultJsonStr = JSON.stringify(vaultObj, null, 2) + '\n';
      const apiUrl = `https://api.github.com/repos/${repo}/contents/static/memos-vault.json`;
      const getRes = await fetch(`${apiUrl}?ref=${branch}`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/vnd.github.v3+json' }
      });
      let sha;
      if (getRes.status === 200) {
        const fileData = await getRes.json();
        sha = fileData.sha;
      } else if (getRes.status !== 404) {
        throw new Error(`Token 验证失败 (${getRes.status})`);
      }
      const putPayload = {
        message: 'chore(vault): update encrypted password vault',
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
      if (!putRes.ok) throw new Error('上传加密保险箱失败');
      cachedVault = vaultObj;
      saveActiveAuth({ repo, branch, token }, true);
      showGalleryToast('🎉 云端密码保险箱创建成功！全站可输密码直发');
      closeGalleryAuthModal();
    } catch (err) {
      alert(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
    }
  };

  window.clearGalleryAuth = function () {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    refreshGalleryAuthUI();
    showGalleryToast('已清除本机解锁状态');
    closeGalleryAuthModal();
  };

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function uploadPhotoBinaryToGitHub(auth, file) {
    const repo = auth.repo || DEFAULT_REPO;
    const branch = auth.branch || DEFAULT_BRANCH;
    const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const filePath = `static/gallery/${safeName}`;
    const apiUrl = `https://api.github.com/repos/${repo}/contents/${filePath}`;
    const base64Content = await fileToBase64(file);
    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${auth.token}`,
        'Accept': 'application/vnd.github.v3+json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        message: `feat(gallery): upload photo ${safeName}`,
        content: base64Content,
        branch: branch
      })
    });
    if (!putRes.ok) {
      const err = await putRes.json();
      throw new Error(`图片文件上传失败: ${err.message || putRes.statusText}`);
    }
    return `/gallery/${safeName}`;
  }

  function readAllPhotosFromDom() {
    return getCards().map((card) => {
      const tagsRaw = card.getAttribute('data-tags') || '';
      return {
        id: card.getAttribute('data-id'),
        title: card.getAttribute('data-title') || '',
        url: card.getAttribute('data-url') || '',
        album: card.getAttribute('data-album') || '17japan',
        albumTitle: card.getAttribute('data-album-title') || '',
        location: card.getAttribute('data-location') || '',
        date: card.getAttribute('data-date') || '',
        camera: card.getAttribute('data-camera') || '',
        lens: card.getAttribute('data-lens') || '',
        focalLength: card.getAttribute('data-focal') || '',
        aperture: card.getAttribute('data-aperture') || '',
        shutter: card.getAttribute('data-shutter') || '',
        iso: card.getAttribute('data-iso') || '',
        tags: tagsRaw ? tagsRaw.split(',').filter(Boolean) : []
      };
    });
  }

  function buildPhotoYamlEntry(p) {
    const q = (s) => String(s || '').replace(/"/g, '\\"');
    let out = `\n- id: "${q(p.id)}"\n  title: "${q(p.title)}"\n  url: "${q(p.url)}"\n`;
    if (p.album) out += `  album: "${q(p.album)}"\n`;
    if (p.albumTitle) out += `  albumTitle: "${q(p.albumTitle)}"\n`;
    if (p.location) out += `  location: "${q(p.location)}"\n`;
    if (p.date) out += `  date: "${q(p.date)}"\n`;
    if (p.camera) out += `  camera: "${q(p.camera)}"\n`;
    if (p.lens) out += `  lens: "${q(p.lens)}"\n`;
    if (p.focalLength) out += `  focalLength: "${q(p.focalLength)}"\n`;
    if (p.aperture) out += `  aperture: "${q(p.aperture)}"\n`;
    if (p.shutter) out += `  shutter: "${q(p.shutter)}"\n`;
    if (p.iso) out += `  iso: "${q(p.iso)}"\n`;
    if (p.tags && p.tags.length > 0) {
      out += `  tags: [${p.tags.map((t) => `"${q(t)}"`).join(', ')}]\n`;
    }
    return out;
  }

  async function commitPhotosYamlToGitHub(auth, photoList, commitMsg) {
    const repo = auth.repo || DEFAULT_REPO;
    const branch = auth.branch || DEFAULT_BRANCH;
    const filePath = 'data/photos.yaml';
    const apiUrl = `https://api.github.com/repos/${repo}/contents/${filePath}`;
    const getRes = await fetch(`${apiUrl}?ref=${branch}`, {
      headers: { 'Authorization': `Bearer ${auth.token}`, 'Accept': 'application/vnd.github.v3+json' }
    });
    let fileSha;
    if (getRes.status === 200) {
      const fileData = await getRes.json();
      fileSha = fileData.sha;
    } else if (getRes.status !== 404) {
      throw new Error(`读取 data/photos.yaml 失败 (${getRes.status})`);
    }
    const header = '# ==============================================================================\n# 摄影作品集数据源 (Photo Gallery & EXIF Metadata)\n# ==============================================================================\n';
    const yamlContent = header + photoList.map(buildPhotoYamlEntry).join('');
    const putPayload = {
      message: commitMsg,
      content: btoa(unescape(encodeURIComponent(yamlContent))),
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
      const err = await putRes.json();
      throw new Error(`同步 data/photos.yaml 失败: ${err.message || putRes.statusText}`);
    }
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
  }

  function renderOrUpdatePhotoCard(p, isEdit) {
    let card = document.getElementById(p.id);
    if (!card) {
      card = document.createElement('article');
      card.id = p.id;
    }
    const previewUrl = (selectedLocalFile && p.url.startsWith('/gallery/'))
      ? URL.createObjectURL(selectedLocalFile)
      : p.url;

    card.className = 'photo-card photo-card--highlight';
    card.setAttribute('data-id', p.id);
    card.setAttribute('data-album', p.album);
    card.setAttribute('data-album-title', p.albumTitle);
    card.setAttribute('data-title', p.title);
    card.setAttribute('data-url', p.url);
    card.setAttribute('data-camera', p.camera);
    card.setAttribute('data-lens', p.lens);
    card.setAttribute('data-focal', p.focalLength);
    card.setAttribute('data-aperture', p.aperture);
    card.setAttribute('data-shutter', p.shutter);
    card.setAttribute('data-iso', p.iso);
    card.setAttribute('data-location', p.location);
    card.setAttribute('data-date', p.date);
    card.setAttribute('data-tags', (p.tags || []).join(','));

    card.innerHTML = `
      <div class="photo-card__visual">
        <div class="photo-card__img-box" onclick="openPhotoModalById('${escapeHtml(p.id)}')">
          <img src="${escapeHtml(previewUrl)}" alt="${escapeHtml(p.title)}" class="photo-card__img nozoom" />
          <div class="photo-card__hover-overlay">
            <span class="photo-card__zoom-badge"><span>查看 EXIF</span></span>
          </div>
        </div>
      </div>
      <div class="photo-card__hud">
        <div class="photo-hud__primary">
          ${p.camera ? `<div class="photo-hud__camera"><span class="photo-hud__val">${escapeHtml(p.camera)}</span></div>` : ''}
          ${p.lens ? `<div class="photo-hud__lens"><span class="photo-hud__divider">&middot;</span><span class="photo-hud__val">${escapeHtml(p.lens)}</span></div>` : ''}
        </div>
        <div class="photo-hud__exposure">
          ${p.focalLength ? `<span class="photo-pill">${escapeHtml(p.focalLength)}</span>` : ''}
          ${p.aperture ? `<span class="photo-pill">${escapeHtml(p.aperture)}</span>` : ''}
          ${p.shutter ? `<span class="photo-pill">${escapeHtml(p.shutter)}</span>` : ''}
          ${p.iso ? `<span class="photo-pill">ISO ${escapeHtml(p.iso)}</span>` : ''}
        </div>
        <div class="photo-hud__meta">
          ${p.location ? `<div class="photo-hud__location"><span>${escapeHtml(p.location)}</span></div>` : ''}
          ${p.date ? `<div class="photo-hud__date"><span class="photo-hud__divider">&middot;</span><time>${escapeHtml(p.date)}</time></div>` : ''}
          <div class="photo-hud__actions">
            <button type="button" class="photo-hud__btn" onclick="copyPhotoLink('${escapeHtml(p.id)}')" title="复制链接">🔗</button>
            <button type="button" class="photo-hud__btn" onclick="openEditPhotoModal('${escapeHtml(p.id)}')" title="编辑">✏️</button>
            <button type="button" class="photo-hud__btn photo-hud__btn--danger" onclick="handleDeletePhoto('${escapeHtml(p.id)}')" title="删除">🗑️</button>
          </div>
        </div>
      </div>
    `;

    if (!isEdit) stream.insertBefore(card, stream.firstChild);
    filterPhotos();
  }

  window.handlePhotoPublishSubmit = async function (e) {
    e.preventDefault();
    const editId = document.getElementById('photo-edit-id').value.trim();
    let url = document.getElementById('photo-input-url').value.trim();
    const title = document.getElementById('photo-input-title').value.trim();
    const date = document.getElementById('photo-input-date').value.trim();
    const album = document.getElementById('photo-input-album').value.trim() || 'default';
    const albumTitle = document.getElementById('photo-input-album-title').value.trim() || album;
    const camera = document.getElementById('photo-input-camera').value.trim();
    const lens = document.getElementById('photo-input-lens').value.trim();
    const focalLength = document.getElementById('photo-input-focal').value.trim();
    const aperture = document.getElementById('photo-input-aperture').value.trim();
    const shutter = document.getElementById('photo-input-shutter').value.trim();
    const iso = document.getElementById('photo-input-iso').value.trim();
    const location = document.getElementById('photo-input-location').value.trim();
    const tagsStr = document.getElementById('photo-input-tags').value.trim();
    const quickPwd = document.getElementById('gallery-quick-password')?.value || '';
    const remember = document.getElementById('gallery-remember-device')?.checked ?? true;
    const shouldUploadBinary = selectedLocalFile && document.getElementById('photo-upload-to-github')?.checked;

    const submitBtn = document.getElementById('gallery-btn-submit');
    const submitText = document.getElementById('gallery-btn-submit-text');
    const origLabel = submitText.textContent;
    submitBtn.disabled = true;
    submitText.textContent = '正在同步...';

    try {
      const auth = await ensureUnlockedToken(quickPwd, remember);
      if (shouldUploadBinary) {
        submitText.textContent = '正在上传原图至仓库...';
        url = await uploadPhotoBinaryToGitHub(auth, selectedLocalFile);
      }
      const photoItem = {
        id: editId || `photo-${Date.now()}`,
        title: title,
        url: url,
        album: album,
        albumTitle: albumTitle,
        location: location,
        date: date,
        camera: camera,
        lens: lens,
        focalLength: focalLength,
        aperture: aperture,
        shutter: shutter,
        iso: iso,
        tags: tagsStr ? tagsStr.split(/[,，\s]+/).filter(Boolean) : []
      };
      submitText.textContent = '正在更新画廊数据...';
      const allPhotos = readAllPhotosFromDom();
      if (editId) {
        const idx = allPhotos.findIndex((p) => p.id === editId);
        if (idx !== -1) allPhotos[idx] = photoItem;
        else allPhotos.unshift(photoItem);
      } else {
        allPhotos.unshift(photoItem);
      }
      const commitMsg = editId ? `chore(gallery): update photo ${photoItem.id}` : `feat(gallery): add new photo ${photoItem.title}`;
      await commitPhotosYamlToGitHub(auth, allPhotos, commitMsg);
      renderOrUpdatePhotoCard(photoItem, Boolean(editId));
      showGalleryToast(editId ? '✨ 摄影作品已更新并同步至 GitHub' : '🎉 摄影作品发布成功！');
      document.getElementById('gallery-quick-password').value = '';
      closePhotoPublishModal();
    } catch (err) {
      alert(err.message);
    } finally {
      submitBtn.disabled = false;
      submitText.textContent = origLabel;
    }
  };

  window.handleDeletePhoto = async function (id) {
    const card = document.getElementById(id);
    if (!card) return;
    let auth = getActiveAuth();
    if (!auth || !auth.token) {
      const pwd = prompt('🔑 请输入发布密码以删除此摄影作品：');
      if (!pwd) return;
      try {
        auth = await ensureUnlockedToken(pwd, true);
      } catch (err) {
        alert(err.message);
        return;
      }
    } else if (!confirm('确定要从画廊删除这张摄影作品吗？')) {
      return;
    }
    try {
      showGalleryToast('正在从仓库删除...');
      const remaining = readAllPhotosFromDom().filter((p) => p.id !== id);
      await commitPhotosYamlToGitHub(auth, remaining, `chore(gallery): delete photo ${id}`);
      card.style.opacity = '0';
      card.style.transform = 'scale(0.96)';
      setTimeout(() => {
        card.remove();
        filterPhotos();
      }, 220);
      showGalleryToast('🗑️ 已删除作品并同步至 GitHub');
    } catch (err) {
      alert(`删除失败: ${err.message}`);
    }
  };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closePhotoPublishModal();
      closeGalleryAuthModal();
    }
  });

  refreshGalleryAuthUI();
})();
