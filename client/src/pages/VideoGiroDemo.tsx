import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import './video-giro-demo.css';

/** Video proporcionado por el usuario para la fase piloto de Carta.
 * Los recursos se incluyen en client/public/media y no requieren instalación manual.
 * Es una referencia audiovisual, NO un plato oficial B3 ni un Canvas 360° controlable.
 */
export function VideoGiroDemo({ fallbackImage }: { fallbackImage?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [inView, setInView] = useState(false);
  const [mediaError, setMediaError] = useState(false);
  const [useExistingClip, setUseExistingClip] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    const video = videoRef.current;
    if (!video || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      setInView(Boolean(entry?.isIntersecting));
    }, { threshold: 0.4 });
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || mediaError) return;
    const shouldPlay = inView && !reduced;
    if (!shouldPlay) {
      video.pause();
      return;
    }
    void video.play().catch(() => {});
    return () => video.pause();
  }, [inView, reduced, mediaError, useExistingClip]);


  return <section id="b3-video-giro" className="b3-ci-motion-feature" aria-label="Presentación referencial">
    <div className="b3-ci-motion-stage">
      {!mediaError ? <video
        ref={videoRef}
        className="b3-ci-motion-video"
        src={useExistingClip ? '/media/b3-giro-demo.mp4' : '/media/b3-medio-pollo-giro.mp4'}
        poster={useExistingClip ? '/media/b3-giro-poster.webp' : '/media/b3-medio-pollo-poster.webp'}
        loop muted playsInline preload="metadata"
        disablePictureInPicture
        aria-label="Presentación referencial de pollo a la brasa"
        onError={() => { if (!useExistingClip) setUseExistingClip(true); else setMediaError(true); }}
      /> : fallbackImage ? <img className="b3-ci-motion-fallback" src={fallbackImage} alt="Referencia visual de comida a la brasa" loading="lazy"/> :
        <div className="b3-ci-motion-unavailable"><span>Imagen no disponible</span></div>}
      <span className="b3-ci-motion-watermark">IMAGEN REFERENCIAL · NO ES PLATO OFICIAL B3</span>
    </div>
  </section>;
}
