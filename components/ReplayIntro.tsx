"use client";

export function ReplayIntro() {
  return (
    <button
      type="button"
      className="link cursor-pointer py-2 motion-reduce:hidden"
      onClick={() => {
        scrollTo({ top: 0, behavior: "instant" });
        dispatchEvent(new Event("hydra:replay"));
      }}
    >
      Replay the intro
    </button>
  );
}
