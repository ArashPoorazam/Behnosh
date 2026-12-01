"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

const reel = "/assets/reel/behnoush-reel-v1.mp4";
const poster = "/assets/reel/behnoush-reel-poster-v1.webp";

export function HomeReel() {
  const root = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const [paused, setPaused] = useState(false);
  const [manualPlay, setManualPlay] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [watching, setWatching] = useState(false);

  useEffect(() => {
    const film = video.current;
    if (!film) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    const sync = () => {
      if (
        inView &&
        !document.hidden &&
        !paused &&
        (!motion.matches || manualPlay)
      ) {
        void film.play().catch(() => setPlaying(false));
      } else {
        film.pause();
      }
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        sync();
      },
      { threshold: 0 },
    );
    if (root.current) observer.observe(root.current);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      film.pause();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
    };
  }, [paused, manualPlay]);

  const watch = () => {
    const film = video.current;
    if (!film) return;
    setWatching(true);
    setManualPlay(true);
    setPaused(false);
    film.currentTime = 0;
    film.muted = false;
    void film.play().catch(() => setPlaying(false));
    film.focus({ preventScroll: true });
  };
  const close = () => {
    setWatching(false);
    setPaused(false);
    if (video.current) {
      video.current.muted = true;
      video.current.loop = true;
      void video.current.play().catch(() => setPlaying(false));
    }
    requestAnimationFrame(() =>
      playButton.current?.focus({ preventScroll: true }),
    );
  };

  return (
    <section
      ref={root}
      id="brand-reel"
      className="home-reel"
      data-watching={watching}
      aria-label="فیلم دنیای بهنوش"
      onKeyDown={(event) => {
        if (event.key === "Escape" && watching) close();
        if (event.code === "Space" && watching) {
          event.preventDefault();
          setPaused(!video.current?.paused);
        }
      }}
    >
      <img
        className="home-reel-poster"
        src={poster}
        alt=""
        width={1280}
        height={720}
        fetchPriority="high"
      />
      <video
        ref={video}
        src={reel}
        className="home-reel-video"
        muted={!watching}
        loop={!watching}
        controls={false}
        disablePictureInPicture
        playsInline
        preload="auto"
        poster={poster}
        tabIndex={watching ? 0 : -1}
        aria-label="فیلم معرفی نوشیدنی‌های بهنوش"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={close}
        onError={() => setFailed(true)}
      />
      <div className="home-reel-shade" />
      <div className="home-reel-center" inert={watching}>
        <button
          ref={playButton}
          className="home-reel-play"
          onClick={watch}
          aria-label="تماشای فیلم بهنوش"
        >
          <Play
            size={22}
            fill="currentColor"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>
            تماشای
            <br />
            فیلم
          </span>
        </button>
        <p>بهنوش، یک دنیا طعم</p>
        <span className="home-reel-signature" dir="ltr">
          BEHNOUSH · SINCE 1966
        </span>
      </div>
      <div className="home-reel-bottom">
        {!failed && !watching && (
          <button
            className="home-reel-pause"
            aria-label={
              playing ? "توقف ویدیوی پس‌زمینه" : "پخش ویدیوی پس‌زمینه"
            }
            onClick={() => {
              if (playing) setPaused(true);
              else {
                setManualPlay(true);
                setPaused(false);
                void video.current?.play().catch(() => setPlaying(false));
              }
            }}
          >
            {playing ? (
              <Pause size={17} aria-hidden="true" />
            ) : (
              <Play size={17} aria-hidden="true" />
            )}
          </button>
        )}
        {failed && (
          <p role="status">پخش فیلم در دسترس نیست. لطفاً دوباره تلاش کنید.</p>
        )}
      </div>
    </section>
  );
}
