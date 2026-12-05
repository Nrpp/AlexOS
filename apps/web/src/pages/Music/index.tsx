import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { MUSIC_URL } from "../../app/navigation";

/**
 * CarPi (the Bluetooth/Spotify music screen on the same Pi) embedded in
 * an iframe instead of navigated to: leaving the AlexOS page would drop
 * browser fullscreen, both on the way there and on the way back.
 *
 * Portalled to <body> so `fixed` covers the whole screen - AppShell's
 * animated route wrapper uses transforms, which would otherwise make
 * `fixed` relative to it.
 */
export default function MusicPage() {
  const navigate = useNavigate();

  useEffect(() => {
    const musicOrigin = new URL(MUSIC_URL, window.location.href).origin;
    // CarPi's own "AlexOS" button asks us to close it when embedded.
    const onMessage = (event: MessageEvent) => {
      if (event.origin === musicOrigin && (event.data as { type?: string } | null)?.type === "alexos:home") {
        navigate("/");
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [navigate]);

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black">
      <iframe src={MUSIC_URL} title="Música" allow="autoplay; fullscreen" className="h-full w-full border-0" />
      <button
        type="button"
        onClick={() => navigate("/")}
        className="fixed bottom-6 right-6 flex items-center gap-2 rounded-full bg-surface/80 px-4 py-3 text-body text-text-primary shadow-soft backdrop-blur-xl transition-colors duration-base ease-out hover:bg-surface-hover"
        aria-label="Volver a AlexOS"
      >
        <span className="material-symbols-rounded text-xl" aria-hidden>
          arrow_back
        </span>
        AlexOS
      </button>
    </div>,
    document.body,
  );
}
