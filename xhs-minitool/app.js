(function () {
  var SPRITES = {
    idle: './assets/baby_idle.webp',
    pretty: './assets/baby_pretty.webp',
    cute: './assets/baby_cute.webp',
    progress: './assets/baby_progress.webp',
    rich: './assets/baby_rich.webp',
    party: './assets/baby_party.webp'
  };
  var CHARMS = [
    './assets/charm_heart.webp',
    './assets/charm_redpacket.webp',
    './assets/charm_envelope.webp'
  ];
  var SLOTS = [
    [22, 80, 'back'], [78, 80, 'back'], [14, 68, 'back'], [86, 68, 'back'],
    [28, 58, 'back'], [72, 58, 'back'], [18, 90, 'front'], [82, 90, 'front'],
    [35, 93, 'front'], [65, 93, 'front'], [50, 95, 'front']
  ];
  var STORAGE = 'xhs_2027_wishes_v1';
  var wishes = [];
  try {
    wishes = JSON.parse(localStorage.getItem(STORAGE) || '[]');
    if (!Array.isArray(wishes)) wishes = [];
  } catch (e) {
    wishes = [];
  }

  var cnt = document.getElementById('cnt');
  var bubble = document.getElementById('bubble');
  var rig = document.getElementById('rig');
  var charImg = document.getElementById('charImg');
  var pileBack = document.getElementById('pileBack');
  var pileFront = document.getElementById('pileFront');
  var orb = document.getElementById('orb');
  var cap = document.getElementById('cap');
  var transcript = document.getElementById('transcript');
  var posterModal = document.getElementById('posterModal');
  var posterCanvas = document.getElementById('posterCanvas');

  var resetTimer = null;
  var rec = null;
  var spoken = '';
  var holding = false;

  function renderPile() {
    cnt.textContent = String(wishes.length);
    pileBack.innerHTML = '';
    pileFront.innerHTML = '';
    var visible = wishes.slice(-18);
    for (var i = 0; i < visible.length; i++) {
      var slot = SLOTS[i % SLOTS.length];
      var img = document.createElement('img');
      img.className = 'charm';
      img.src = CHARMS[i % CHARMS.length];
      img.alt = '';
      img.style.left = slot[0] + '%';
      img.style.top = slot[1] + '%';
      (slot[2] === 'front' ? pileFront : pileBack).appendChild(img);
    }
  }
  renderPile();

  function classify(t) {
    var s = (t || '').replace(/\s+/g, '');
    if (/漂亮|美|好看|颜值/.test(s)) return ['pretty', '2027 颜值拉满，闪闪发光 ✨'];
    if (/可爱|萌|贴贴|喜欢/.test(s)) return ['cute', '接住你的 2027 满满爱心 💗'];
    if (/进步|加油|升职|最棒|成功/.test(s)) return ['progress', '2027 一路开挂冲鸭 💪'];
    if (/暴富|发财|红包|有钱|搞钱/.test(s)) return ['rich', '墨镜戴好，2027 暴富好运来 🧧'];
    return ['party', '2027 新年快乐，万事胜意 🎊'];
  }

  function showBubble(msg, ms) {
    bubble.textContent = msg;
    bubble.classList.add('show');
    clearTimeout(resetTimer);
    resetTimer = setTimeout(function () {
      charImg.src = SPRITES.idle;
      bubble.classList.remove('show');
    }, ms || 4000);
  }

  function trigger(text) {
    var res = classify(text);
    var pose = res[0];
    var reply = res[1];
    wishes.push({ text: text || '2027 新年好运', pose: pose, at: Date.now() });
    try {
      localStorage.setItem(STORAGE, JSON.stringify(wishes.slice(-30)));
    } catch (e) {}
    renderPile();
    rig.classList.remove('bonk');
    void rig.offsetWidth;
    rig.classList.add('bonk');
    charImg.src = SPRITES[pose] || SPRITES.party;
    showBubble(reply, 4000);
  }

  orb.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    holding = true;
    spoken = '';
    orb.classList.add('holding');
    cap.textContent = '正在听你说 2027 愿望，松开触发变身';
    transcript.textContent = '';
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      try {
        rec = new SR();
        rec.lang = 'zh-CN';
        rec.interimResults = true;
        rec.onresult = function (ev) {
          var t = '';
          for (var i = 0; i < ev.results.length; i++) {
            t += ev.results[i][0].transcript;
          }
          spoken = t.trim();
          if (holding && spoken) transcript.textContent = '“' + spoken + '”';
        };
        rec.start();
      } catch (err) {}
    }
  });

  window.addEventListener('pointerup', function () {
    if (!holding) return;
    holding = false;
    orb.classList.remove('holding');
    cap.textContent = '按住说一句 2027 新年愿望';
    if (rec) {
      try { rec.stop(); } catch (err) {}
      rec = null;
    }
    setTimeout(function () {
      transcript.textContent = '';
      trigger(spoken || '2027 暴富漂亮开心');
    }, 280);
  });

  document.getElementById('saveCardBtn').addEventListener('click', function () {
    posterModal.classList.add('open');
    var ctx = posterCanvas.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, 1080);
    g.addColorStop(0, '#FFFDF9');
    g.addColorStop(1, '#FFE6D8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#D9A14A';
    ctx.font = '700 28px sans-serif';
    ctx.fillText('2027 · NEW YEAR', 540, 100);
    ctx.fillStyle = '#4A2722';
    ctx.font = '800 58px sans-serif';
    ctx.fillText('我的 2027 好运已就位', 540, 180);
    var im = new Image();
    im.onload = function () {
      ctx.drawImage(im, 270, 230, 540, 640);
      ctx.fillStyle = '#5B322C';
      ctx.font = '700 36px sans-serif';
      ctx.fillText('已收集 ' + wishes.length + ' 份 2027 新年祝福', 540, 960);
    };
    im.src = './assets/baby_party.webp';
  });

  document.getElementById('closePoster').addEventListener('click', function () {
    posterModal.classList.remove('open');
  });

  document.getElementById('dlPoster').addEventListener('click', function () {
    var dataUrl = posterCanvas.toDataURL('image/png');
    if (window.xhs && typeof window.xhs.saveMediaToPhotosAlbum === 'function') {
      try {
        window.xhs.saveMediaToPhotosAlbum({
          items: [{ type: 'image', data: dataUrl }],
          success: function () { showBubble('已保存到相册，去发笔记吧 ✨', 2600); },
          fail: function () { showBubble('保存未成功，请长按图片保存', 2600); }
        });
        return;
      } catch (err) {}
    }
    var a = document.createElement('a');
    a.download = '我的2027跨年好运图.png';
    a.href = dataUrl;
    a.click();
  });
})();
