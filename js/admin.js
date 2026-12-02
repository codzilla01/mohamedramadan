(function () {
  'use strict';
  var LANGS = ['ar', 'en', 'fr'];
  var LANG_LABELS = { ar: 'العربية', en: 'English', fr: 'Français' };
  var STORAGE_KEY = 'mr-content-draft-v1';
  var GROUPS = [
    ['all', 'كل النصوص'], ['meta', 'عنوان ووصف الموقع'], ['brand', 'الهوية'], ['nav', 'القوائم'],
    ['hero', 'الواجهة الرئيسية'], ['profile', 'النبذة المهنية'], ['practice', 'التخصصات'],
    ['services', 'الخدمات'], ['process', 'آلية العمل'], ['wizard', 'معالج الاستشارة'],
    ['insights', 'قسم المقالات'], ['art', 'المقالات'], ['faq', 'الأسئلة الشائعة'],
    ['contact', 'التواصل'], ['footer', 'التذييل'], ['wa', 'رسائل واتساب'], ['bar', 'شريط الهاتف'],
    ['a11y', 'إتاحة الموقع'], ['other', 'نصوص أخرى']
  ];
  var groupLabels = Object.fromEntries(GROUPS.map(function (x) { return [x[0], x[1]]; }));
  var published = { text: {}, images: {}, settings: {} };
  var content = { text: {}, images: {}, settings: {} };
  var selected = 'all';
  var searchTerm = '';
  var langFilter = 'all';
  var modifiedOnly = false;
  var toastTimer = null;

  function clone(v) { return JSON.parse(JSON.stringify(v || {})); }
  function merge(base, extra) {
    var out = clone(base);
    Object.keys(extra || {}).forEach(function (key) {
      var a = out[key], b = extra[key];
      if (b && typeof b === 'object' && !Array.isArray(b)) out[key] = merge(a, b);
      else out[key] = b;
    });
    return out;
  }
  function category(key) {
    var prefix = key.split('.')[0];
    return groupLabels[prefix] ? prefix : 'other';
  }
  function safeText(value) { return String(value == null ? '' : value); }
  function htmlToPlain(html) {
    if (!html || !/<[a-z][\s\S]*>/i.test(html)) return safeText(html);
    var tmp = document.createElement('div');
    tmp.innerHTML = html
      .replace(/<li[^>]*>/gi, '\n• ')
      .replace(/<\/(p|div|li|ul|ol|h[1-6])>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n');
    return (tmp.textContent || tmp.innerText || '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  function plainToHtml(text) {
    var lines = safeText(text).split(/\r?\n/);
    var out = [];
    var inList = false;
    function esc(s) {
      return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    lines.forEach(function (raw) {
      var line = raw.trim();
      if (!line) {
        if (inList) { out.push('</ul>'); inList = false; }
        return;
      }
      if (/^[•\-\*]\s+/.test(line)) {
        if (!inList) { out.push('<ul>'); inList = true; }
        var item = esc(line.replace(/^[•\-\*]\s+/, ''));
        item = item.replace(/^([^.:]{2,50}[.:])\s+/, '<strong>$1</strong> ');
        out.push('<li>' + item + '</li>');
      } else {
        if (inList) { out.push('</ul>'); inList = false; }
        var p = esc(line).replace(/^([^:]{2,40}:)\s+/, '<strong>$1</strong> ');
        out.push('<p>' + p + '</p>');
      }
    });
    if (inList) out.push('</ul>');
    return out.join('');
  }
  function showToast(msg) {
    var toast = document.getElementById('admin-toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 3200);
  }
  function setStatus(text, dirty) {
    var el = document.getElementById('save-state');
    el.textContent = text;
    el.classList.toggle('is-dirty', !!dirty);
  }
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(content));
      setStatus('المسودة محفوظة على هذا الجهاز', true);
    } catch (e) {
      setStatus('تعذّر الحفظ في المتصفح. نزّل ملف النشر لحفظ نسخة.', true);
    }
  }
  function ensureText(lang) {
    if (!content.text) content.text = {};
    if (!content.text[lang]) content.text[lang] = {};
  }
  function getValue(lang, key) {
    if (content.text && content.text[lang] && Object.prototype.hasOwnProperty.call(content.text[lang], key)) return content.text[lang][key];
    return (window.I18N[lang] || {})[key] || '';
  }
  function allKeys() { return Object.keys(window.I18N.ar || {}).sort(); }
  function renderNav() {
    var nav = document.getElementById('category-nav');
    var keys = allKeys();
    nav.innerHTML = '';
    GROUPS.forEach(function (group) {
      var count = group[0] === 'all' ? keys.length : keys.filter(function (key) { return category(key) === group[0]; }).length;
      if (!count) return;
      var button = document.createElement('button');
      button.type = 'button'; button.className = 'category-button' + (selected === group[0] ? ' is-active' : '');
      button.innerHTML = '<span></span><small></small>';
      button.querySelector('span').textContent = group[1];
      button.querySelector('small').textContent = count;
      button.addEventListener('click', function () { selected = group[0]; renderNav(); renderFields(); });
      nav.appendChild(button);
    });
  }
  function getPublishedValue(lang, key) {
    if (published.text && published.text[lang] && Object.prototype.hasOwnProperty.call(published.text[lang], key)) return published.text[lang][key];
    return (window.I18N[lang] || {})[key] || '';
  }
  function isKeyModified(key) {
    return LANGS.some(function (lang) {
      return safeText(getValue(lang, key)) !== safeText(getPublishedValue(lang, key));
    });
  }
  function matches(key) {
    if (selected !== 'all' && category(key) !== selected) return false;
    if (modifiedOnly && !isKeyModified(key)) return false;
    if (!searchTerm) return true;
    var q = searchTerm.toLocaleLowerCase();
    return key.toLocaleLowerCase().includes(q) || LANGS.some(function (lang) { return getValue(lang, key).toLocaleLowerCase().includes(q); });
  }
  function renderFields() {
    var list = document.getElementById('copy-list');
    var keys = allKeys().filter(matches);
    var visibleLangs = langFilter === 'all' ? LANGS : [langFilter];
    list.innerHTML = '';
    document.getElementById('section-title').textContent = selected === 'all' ? 'كل نصوص الموقع' : groupLabels[selected];
    document.getElementById('result-count').textContent = keys.length + ' نص';
    document.getElementById('empty-state').hidden = keys.length > 0;
    keys.forEach(function (key) {
      var modified = isKeyModified(key);
      var row = document.createElement('article');
      row.className = 'copy-row' + (modified ? ' is-modified' : '');
      var heading = document.createElement('div');
      heading.className = 'copy-row-heading';
      var titleWrap = document.createElement('div');
      titleWrap.className = 'copy-row-title';
      var title = document.createElement('strong');
      var labelText = (window.I18N.ar || {})[key] || key;
      if (key.endsWith('.body')) labelText = 'محتوى المقال: ' + ((window.I18N.ar || {})[key.replace('.body', '.t')] || key);
      else labelText = String(labelText).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      if (labelText.length > 100) labelText = labelText.slice(0, 97) + '…';
      title.textContent = labelText;
      titleWrap.appendChild(title);
      if (modified) {
        var badge = document.createElement('span');
        badge.className = 'modified-badge';
        badge.textContent = 'معدّل';
        titleWrap.appendChild(badge);
      }
      var metaWrap = document.createElement('div');
      metaWrap.className = 'copy-row-meta';
      if (modified) {
        var resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'reset-field-btn';
        resetBtn.textContent = 'استعادة';
        resetBtn.addEventListener('click', function () {
          LANGS.forEach(function (lang) {
            if (content.text && content.text[lang]) delete content.text[lang][key];
          });
          save(); renderFields(); showToast('تمت استعادة النص الأصلي');
        });
        metaWrap.appendChild(resetBtn);
      }
      var code = document.createElement('code'); code.textContent = key;
      metaWrap.appendChild(code);
      heading.append(titleWrap, metaWrap);
      var translations = document.createElement('div');
      translations.className = 'translation-grid' + (visibleLangs.length === 1 ? ' is-single' : '');
      visibleLangs.forEach(function (lang) {
        var wrap = document.createElement('label'); wrap.className = 'translation-field';
        var language = document.createElement('span'); language.textContent = LANG_LABELS[lang];
        var input = document.createElement('textarea');
        var isBody = key.endsWith('.body');
        input.value = isBody ? htmlToPlain(getValue(lang, key)) : safeText(getValue(lang, key));
        input.lang = lang; input.dir = lang === 'ar' ? 'rtl' : 'ltr'; input.rows = isBody ? 8 : 3;
        input.setAttribute('aria-label', LANG_LABELS[lang] + ': ' + key);
        input.addEventListener('input', function () {
          ensureText(lang);
          content.text[lang][key] = isBody ? plainToHtml(input.value) : input.value;
          save();
          input.style.height = 'auto';
          input.style.height = input.scrollHeight + 'px';
          var nowMod = isKeyModified(key);
          row.classList.toggle('is-modified', nowMod);
        });
        wrap.append(language, input); translations.appendChild(wrap);
      });
      row.append(heading, translations); list.appendChild(row);
    });
  }
  function updateSettingFields() {
    var settings = content.settings || {};
    ['phone', 'whatsapp', 'email', 'messageLanguage'].forEach(function (key) {
      var field = document.getElementById('setting-' + key);
      var fallback = (window.SITE_CONFIG || {})[key];
      field.value = safeText(settings[key] == null ? fallback : settings[key]);
      field.oninput = function () { content.settings[key] = field.value.trim(); save(); };
      field.onchange = function () { content.settings[key] = field.value.trim(); save(); };
    });
  }
  function renderImage(key) {
    var images = content.images || {};
    var value = Object.prototype.hasOwnProperty.call(images, key) ? images[key] : (key === 'portrait' ? 'assets/img/portrait-640.jpg' : 'assets/img/og-image.jpg');
    var field = document.getElementById('image-' + key);
    var preview = document.getElementById(key + '-preview');
    field.value = value.startsWith('data:image/') ? '' : value;
    field.placeholder = value.startsWith('data:image/') ? 'تُستخدم صورة مرفوعة ومضمّنة. اكتب رابطًا لاستبدالها.' : field.getAttribute('data-default-placeholder') || field.placeholder;
    preview.innerHTML = '';
    if (value) {
      var img = document.createElement('img'); img.src = value; img.alt = '';
      img.addEventListener('error', function () { preview.textContent = 'تعذّر تحميل الصورة'; });
      preview.appendChild(img);
    } else {
      var label = document.createElement('span'); label.textContent = key === 'portrait' ? 'الصورة الشخصية' : 'صورة المشاركة'; preview.appendChild(label);
    }
  }
  function bindImages() {
    ['portrait', 'social'].forEach(function (key) {
      var input = document.getElementById('image-' + key);
      input.oninput = function () {
        var next = input.value.trim();
        if (next && !next.startsWith('data:image/')) {
          try { if (new URL(next, location.href).origin !== location.origin) throw new Error('external'); }
          catch (e) { setStatus('استخدم صورة مرفوعة أو مسارًا على نفس الموقع؛ الموارد الخارجية محجوبة.', true); renderImage(key); return; }
        }
        if (!content.images) content.images = {};
        content.images[key] = next; save(); renderImage(key);
      };
      var upload = document.getElementById('upload-' + key);
      upload.onchange = function () {
        var file = upload.files && upload.files[0]; if (!file) return;
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setStatus('اختر صورة بصيغة JPG أو PNG أو WebP', true); return; }
        var reader = new FileReader();
        reader.onload = function () {
          var image = new Image();
          image.onload = function () {
            var max = key === 'portrait' ? 1400 : 1800;
            var scale = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight));
            var canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
            canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
            var data = canvas.toDataURL('image/jpeg', .82);
            if (!content.images) content.images = {};
            content.images[key] = data; save(); renderImage(key); upload.value = '';
            setStatus('تم تضمين الصورة في المسودة. نزّل ملف النشر لحفظها.', true);
          };
          image.onerror = function () { setStatus('تعذّر قراءة هذه الصورة', true); };
          image.src = reader.result;
        };
        reader.readAsDataURL(file);
      };
      renderImage(key);
    });
  }
  function renderAll() { renderNav(); renderFields(); updateSettingFields(); bindImages(); }
  function download() {
    var blob = new Blob([JSON.stringify(content, null, 2) + '\n'], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob); var a = document.createElement('a');
    a.href = url; a.download = 'content-overrides.json'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    setStatus('تم تنزيل content-overrides.json. ارفعه إلى مجلد js في الاستضافة.', true);
    showToast('تم تنزيل ملف النشر content-overrides.json');
  }
  function importFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(reader.result);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('invalid');
        content = merge(published, parsed);
        save(); renderAll(); setStatus('تم استيراد المحتوى إلى المسودة.', true);
        showToast('تم استيراد الملف بنجاح');
      } catch (e) { setStatus('ملف غير صالح. اختر ملف content-overrides.json.', true); showToast('تعذّر قراءة الملف: صيغة غير صالحة'); }
    };
    reader.readAsText(file, 'utf-8');
  }
  function reset() {
    if (!window.confirm('سيتم حذف مسودة هذا المتصفح والعودة إلى محتوى الموقع المنشور. هل تريد المتابعة؟')) return;
    localStorage.removeItem(STORAGE_KEY); content = clone(published); renderAll(); setStatus('تم إلغاء تعديلات المسودة.', false);
    showToast('تمت استعادة المحتوى المنشور');
  }
  function bindUXControls() {
    var switcher = document.getElementById('lang-switcher');
    if (switcher) {
      switcher.addEventListener('click', function (e) {
        var btn = e.target.closest('button[data-lang]');
        if (!btn) return;
        langFilter = btn.getAttribute('data-lang');
        switcher.querySelectorAll('button').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        renderFields();
      });
    }
    var modBtn = document.getElementById('modified-only-btn');
    if (modBtn) {
      modBtn.addEventListener('click', function () {
        modifiedOnly = !modifiedOnly;
        modBtn.classList.toggle('is-active', modifiedOnly);
        modBtn.setAttribute('aria-pressed', String(modifiedOnly));
        renderFields();
      });
    }
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        var s = document.getElementById('search');
        if (s) { s.focus(); s.select(); }
      }
    });

    var addFaqBtn = document.getElementById('add-faq-btn');
    var quickBox = document.getElementById('quick-add-box');
    var cancelFaqBtn = document.getElementById('cancel-new-faq-btn');
    var saveFaqBtn = document.getElementById('save-new-faq-btn');
    if (addFaqBtn && quickBox) {
      addFaqBtn.addEventListener('click', function () {
        quickBox.hidden = !quickBox.hidden;
        if (!quickBox.hidden) document.getElementById('new-faq-q-ar').focus();
      });
      cancelFaqBtn.addEventListener('click', function () { quickBox.hidden = true; });
      saveFaqBtn.addEventListener('click', function () {
        var q = document.getElementById('new-faq-q-ar').value.trim();
        var a = document.getElementById('new-faq-a-ar').value.trim();
        if (!q || !a) { showToast('يرجى كتابة السؤال والإجابة معاً'); return; }
        var nums = allKeys().filter(function (k) { return /^faq\.q\d+\.q$/.test(k); })
          .map(function (k) { return parseInt(k.match(/\d+/)[0], 10); });
        var nextNum = (nums.length ? Math.max.apply(null, nums) : 0) + 1;
        var qKey = 'faq.q' + nextNum + '.q';
        var aKey = 'faq.q' + nextNum + '.a';
        ensureText('ar');
        content.text.ar[qKey] = q;
        content.text.ar[aKey] = a;
        if (!window.I18N.ar) window.I18N.ar = {};
        window.I18N.ar[qKey] = q;
        window.I18N.ar[aKey] = a;
        save();
        document.getElementById('new-faq-q-ar').value = '';
        document.getElementById('new-faq-a-ar').value = '';
        quickBox.hidden = true;
        selected = 'faq';
        renderNav(); renderFields();
        showToast('تمت إضافة السؤال بنجاح');
      });
    }
  }
  var SECTION_NAMES = {
    hero: 'الواجهة الرئيسية', profile: 'النبذة المهنية', practice: 'التخصصات',
    services: 'الخدمات', process: 'آلية العمل', wizard: 'معالج الاستشارة',
    insights: 'المقالات', faq: 'الأسئلة الشائعة', contact: 'التواصل'
  };
  function renderReports(data, sourceLabel) {
    var total = Number(data.totalVisits) || 0;
    var sections = data.sections || {};
    var daily = data.daily || {};
    document.getElementById('kpi-total-visits').textContent = total.toLocaleString('ar-EG');
    document.getElementById('analytics-source').textContent = sourceLabel;

    var entries = Object.keys(sections).map(function (k) { return [k, Number(sections[k]) || 0]; })
      .sort(function (a, b) { return b[1] - a[1]; });
    var topEl = document.getElementById('kpi-top-section');
    var topSubEl = document.getElementById('kpi-top-section-count');
    if (entries.length) {
      topEl.textContent = SECTION_NAMES[entries[0][0]] || entries[0][0];
      topSubEl.textContent = entries[0][1].toLocaleString('ar-EG') + ' مشاهدة';
    } else {
      topEl.textContent = 'لا توجد بيانات بعد';
      topSubEl.textContent = '';
    }

    var secChart = document.getElementById('sections-chart');
    secChart.innerHTML = '';
    if (!entries.length) {
      secChart.innerHTML = '<p class="chart-empty">سيتم عرض رسم بياني للأقسام بمجرد زيارة الموقع.</p>';
    } else {
      var maxSec = entries[0][1] || 1;
      entries.slice(0, 7).forEach(function (item) {
        var row = document.createElement('div');
        row.className = 'bar-row';
        var pct = Math.max(4, Math.round((item[1] / maxSec) * 100));
        row.innerHTML = '<span class="bar-label"></span><div class="bar-track"><div class="bar-fill"></div></div><span class="bar-val"></span>';
        row.querySelector('.bar-label').textContent = SECTION_NAMES[item[0]] || item[0];
        row.querySelector('.bar-fill').style.width = pct + '%';
        row.querySelector('.bar-val').textContent = item[1].toLocaleString('ar-EG');
        secChart.appendChild(row);
      });
    }

    var dailyChart = document.getElementById('daily-chart');
    dailyChart.innerHTML = '';
    var days = [];
    for (var i = 6; i >= 0; i--) {
      var d = new Date(); d.setDate(d.getDate() - i);
      var key = d.toISOString().slice(0, 10);
      days.push([key.slice(5), Number(daily[key]) || 0]);
    }
    var maxDay = Math.max.apply(null, days.map(function (x) { return x[1]; })) || 1;
    var wrap = document.createElement('div');
    wrap.className = 'daily-bars';
    days.forEach(function (d) {
      var col = document.createElement('div');
      col.className = 'daily-col';
      var pct = d[1] > 0 ? Math.max(8, Math.round((d[1] / maxDay) * 100)) : 0;
      col.innerHTML = '<span class="daily-count"></span><div class="daily-bar-wrap"><div class="daily-bar-fill"></div></div><span class="daily-date"></span>';
      col.querySelector('.daily-count').textContent = d[1] || '';
      col.querySelector('.daily-bar-fill').style.height = pct + '%';
      col.querySelector('.daily-date').textContent = d[0];
      wrap.appendChild(col);
    });
    dailyChart.appendChild(wrap);
  }
  function loadReports() {
    var local = {};
    try { local = JSON.parse(localStorage.getItem('mr-analytics-v1') || '{}'); } catch (e) {}
    fetch('/api/analytics', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('no-api'); return r.json(); })
      .then(function (remote) {
        if (remote && (remote.totalVisits > 0 || Object.keys(remote.sections || {}).length > 0)) {
          renderReports(remote, remote.source === 'vercel-kv' ? 'بيانات حقيقية (Vercel KV)' : 'بيانات حقيقية (السيرفر)');
        } else {
          renderReports(local, 'بيانات حقيقية (المتصفح المحلي)');
        }
      })
      .catch(function () {
        renderReports(local, 'بيانات حقيقية (المتصفح المحلي)');
      });
  }
  function publishToVercel() {
    var btn = document.getElementById('publish-button');
    var token = sessionStorage.getItem('mr-admin-token') || '';
    btn.disabled = true; btn.textContent = 'جارٍ النشر…';
    fetch('/api/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: content, token: token })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.data.error || 'فشل النشر');
        setStatus('تم النشر إلى GitHub/Vercel بنجاح.', false);
        showToast(res.data.message || 'تم النشر بنجاح!');
      })
      .catch(function (err) {
        showToast(err.message || 'تعذّر النشر المباشر؛ يمكنك استخدام تنزيل ملف النشر.');
      })
      .finally(function () {
        btn.disabled = false; btn.textContent = 'نشر مباشر على الموقع';
      });
  }
  function start() {
    var url = new URL('js/content-overrides.json', document.baseURI);
    fetch(url, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('not found'); return r.json(); }).catch(function () { return {}; }).then(function (file) {
      published = merge({ text: {}, images: {}, settings: {} }, file || {});
      var draft = {}; try { draft = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch (e) {}
      content = merge(published, draft || {});
      document.getElementById('search').addEventListener('input', function (e) { searchTerm = e.target.value.trim(); renderFields(); });
      document.getElementById('export-button').addEventListener('click', download);
      document.getElementById('publish-button').addEventListener('click', publishToVercel);
      document.getElementById('refresh-reports-btn').addEventListener('click', function () { loadReports(); showToast('تم تحديث التقارير'); });
      document.getElementById('reset-button').addEventListener('click', reset);
      document.getElementById('import-button').addEventListener('click', function () { document.getElementById('import-file').click(); });
      document.getElementById('import-file').addEventListener('change', function (e) { if (e.target.files[0]) importFile(e.target.files[0]); e.target.value = ''; });
      bindUXControls();
      loadReports();
      renderAll(); setStatus('التعديلات تُحفظ تلقائيًا على هذا الجهاز.', false);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
