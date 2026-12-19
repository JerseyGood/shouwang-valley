/* 方块岛大冒险 · TTS 听力（Web Speech API，降级安全） */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};
  var enabled = true;

  function supported() {
    return typeof root.speechSynthesis !== 'undefined';
  }

  function say(text, rate) {
    if (!enabled || !supported() || !text) return false;
    try {
      root.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = rate || 0.85; // 儿童略慢
      root.speechSynthesis.speak(u);
      return true;
    } catch (e) { return false; }
  }

  function setEnabled(v) { enabled = !!v; }
  function isEnabled() { return enabled; }

  GB.tts = { say: say, supported: supported, setEnabled: setEnabled, isEnabled: isEnabled };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
