import { useEffect, useEffectEvent, useRef } from "react";

function decodeBase64ToPixels(base64) {
  const binary = window.atob(base64);
  const bytes = new Uint8ClampedArray(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.();
    return;
  }

  document.exitFullscreen?.();
}

export default function FrameCanvas({
  active,
  runtime,
  inputMappings,
  onPauseRequest,
  onQuickSave,
  onQuickLoad,
  onScreenshot,
  onExitGame
}) {
  const canvasRef = useRef(null);
  const lastGamepadRef = useRef({});
  const activeSystem = runtime?.system || "gbc";
  const systemMapping = inputMappings?.systems?.[activeSystem] || {};
  const hotkeys = inputMappings?.globalHotkeys || {};

  const drawCurrentFrame = useEffectEvent(async () => {
    if (!active) {
      return;
    }

    await window.helixRetro.emulation.runFrame();
    const frame = await window.helixRetro.emulation.getFrameBuffer();
    const pixels = decodeBase64ToPixels(frame.pixels);
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    canvas.width = frame.width;
    canvas.height = frame.height;

    const context = canvas.getContext("2d", { alpha: false });
    const imageData = new ImageData(pixels, frame.width, frame.height);
    context.putImageData(imageData, 0, 0);
    context.imageSmoothingEnabled = false;
  });

  useEffect(() => {
    if (!active) {
      return undefined;
    }

    let disposed = false;
    let timeoutId = 0;

    const loop = async () => {
      await drawCurrentFrame();
      if (!disposed) {
        timeoutId = window.setTimeout(loop, 33);
      }
    };

    loop();
    return () => {
      disposed = true;
      window.clearTimeout(timeoutId);
    };
  }, [active, drawCurrentFrame]);

  useEffect(() => {
    if (!active) {
      return undefined;
    }

    const handleKey = async (event, pressed) => {
      if (event.repeat && pressed) {
        return;
      }

      const hotkeyEntries = Object.entries(hotkeys);
      const modifierPrefix = `${event.shiftKey ? "Shift+" : ""}${event.code}`;
      const matchedHotkey = hotkeyEntries.find(([, value]) => value === modifierPrefix || value === event.code);

      if (matchedHotkey) {
        event.preventDefault();
        const [action] = matchedHotkey;
        if (action === "pause" && pressed) {
          onPauseRequest();
        }
        if (action === "fullscreen" && pressed) {
          toggleFullscreen();
        }
        if (action === "saveState" && pressed) {
          await onQuickSave?.();
        }
        if (action === "loadState" && pressed) {
          await onQuickLoad?.();
        }
        if (action === "screenshot" && pressed) {
          await onScreenshot?.();
        }
        if (action === "exitGame" && pressed) {
          await onExitGame?.();
        }
        return;
      }

      const buttonEntry = Object.entries(systemMapping).find(([, value]) => value === event.code);
      if (buttonEntry) {
        event.preventDefault();
        await window.helixRetro.emulation.sendInput({
          button: buttonEntry[0],
          state: pressed
        });
      }
    };

    const onKeyDown = (event) => void handleKey(event, true);
    const onKeyUp = (event) => void handleKey(event, false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [active, hotkeys, onPauseRequest, systemMapping]);

  useEffect(() => {
    if (!active) {
      return undefined;
    }

    const gamepadMap = {
      0: "A",
      1: "B",
      4: "L",
      5: "R",
      8: "Select",
      9: "Start",
      12: "Up",
      13: "Down",
      14: "Left",
      15: "Right"
    };

    const poll = () => {
      const gamepad = navigator.getGamepads?.()[0];
      if (!gamepad) {
        return;
      }

      Object.entries(gamepadMap).forEach(async ([buttonIndex, buttonName]) => {
        const nextState = Boolean(gamepad.buttons[buttonIndex]?.pressed);
        if (lastGamepadRef.current[buttonName] === nextState) {
          return;
        }

        lastGamepadRef.current[buttonName] = nextState;
        await window.helixRetro.emulation.sendInput({
          button: buttonName,
          state: nextState
        });
      });
    };

    const intervalId = window.setInterval(poll, 100);
    return () => window.clearInterval(intervalId);
  }, [active]);

  return (
    <div className="frame-shell">
      <canvas ref={canvasRef} className="frame-canvas" />
      {!active ? <div className="frame-overlay">Load a game to start the render loop.</div> : null}
    </div>
  );
}
