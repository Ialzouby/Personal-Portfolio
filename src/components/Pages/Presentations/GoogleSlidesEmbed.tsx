"use client";

import { useState } from "react";
import { PiPresentationChart } from "react-icons/pi";

/* The deck comes from Google Slides and weighs several megabytes, so it loads when it is asked for. */
const GoogleSlidesEmbed = ({ slidesId, title }: { slidesId: string; title: string }) => {
    const [open, setOpen] = useState(false);

    return (
        <div className="slides-container position-relative rounded-4 overflow-hidden border shadow-sm" style={{ background: "#0f1116", aspectRatio: "16 / 9" }}>
            {open ? (
                <iframe
                    src={`https://docs.google.com/presentation/d/e/${slidesId}/embed?start=false&loop=false&delayms=3000`}
                    allowFullScreen
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
                    title={`${title}: slides`}
                ></iframe>
            ) : (
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className="position-absolute w-100 h-100 d-flex flex-column align-items-center justify-content-center gap-3 border-0 bg-transparent text-white px-4"
                    style={{ inset: 0 }}
                >
                    <PiPresentationChart size={44} aria-hidden="true" />
                    <span className="fw-medium" style={{ fontSize: 18, color: "#fff" }}>View the slides</span>
                </button>
            )}
        </div>
    );
};

export default GoogleSlidesEmbed;
