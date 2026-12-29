window.Game = window.Game || {};

window.Game.Input = (function () {
  const keys = {
    left: false,
    right: false,
    jump: false,
  };

  let jumpJustPressed = false;
  let jumpJustReleased = false;
  const listeners = {
    pause: null,
    restart: null,
    mute: null,
    interact: null,
  };

  function mapKey(code) {
    if (code === "ArrowLeft" || code === "KeyA") return "left";
    if (code === "ArrowRight" || code === "KeyD") return "right";
    if (code === "ArrowUp" || code === "KeyW" || code === "Space") return "jump";
    return null;
  }

  function setVirtual(name, isDown) {
    if (name === "jump") {
      if (isDown && !keys.jump) jumpJustPressed = true;
      if (!isDown && keys.jump) jumpJustReleased = true;
    }
    keys[name] = isDown;
  }

  window.addEventListener("keydown", (e) => {
    const k = mapKey(e.code);
    if (k) {
      e.preventDefault();
      if (!e.repeat) setVirtual(k, true);
      window.Game.Audio.unlock();
      return;
    }
    if (!e.repeat) {
      if (e.code === "KeyP" || e.code === "Escape") {
        if (listeners.pause) listeners.pause();
      } else if (e.code === "KeyR") {
        if (listeners.restart) listeners.restart();
      } else if (e.code === "KeyM") {
        if (listeners.mute) listeners.mute();
      } else if (e.code === "KeyE" || e.code === "KeyF" || e.code === "Enter") {
        if (listeners.interact) listeners.interact();
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    const k = mapKey(e.code);
    if (k) {
      e.preventDefault();
      setVirtual(k, false);
    }
  });

  window.addEventListener("blur", () => {
    keys.left = false;
    keys.right = false;
    keys.jump = false;
  });

  function bindTouchControls() {
    const buttons = document.querySelectorAll(".touch-btn[data-key]");
    buttons.forEach((btn) => {
      const name = btn.dataset.key;
      const down = (e) => {
        e.preventDefault();
        window.Game.Audio.unlock();
        btn.classList.add("pressed");
        setVirtual(name, true);
      };
      const up = (e) => {
        e.preventDefault();
        btn.classList.remove("pressed");
        setVirtual(name, false);
      };
      btn.addEventListener("pointerdown", down);
      btn.addEventListener("pointerup", up);
      btn.addEventListener("pointercancel", up);
      btn.addEventListener("pointerleave", up);
    });
  }

  bindTouchControls();

  return {
    get left() { return keys.left; },
    get right() { return keys.right; },
    get jump() { return keys.jump; },
    consumeJumpPress() {
      const v = jumpJustPressed;
      jumpJustPressed = false;
      return v;
    },
    consumeJumpRelease() {
      const v = jumpJustReleased;
      jumpJustReleased = false;
      return v;
    },
    clearEdges() {
      jumpJustPressed = false;
      jumpJustReleased = false;
    },
    onAction(action, fn) {
      listeners[action] = fn;
    },
  };
})();
