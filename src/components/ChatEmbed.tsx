"use client";

import { useState } from "react";

import type { ProjectEmbed } from "@/data/portfolioProjects";

/**
 * A live demo hosted elsewhere, shown inside a project page. It loads only when the visitor asks for it: the hosted
 * app focuses its text box on load, which would otherwise scroll the whole page down to it.
 */
export default function ChatEmbed({ embed }: { embed: ProjectEmbed }) {
  const [open, setOpen] = useState(false);

  return (
    <figure>
      {open ? (
        <iframe
          src={embed.src}
          title={embed.title}
          allow="clipboard-write"
          className="h-[820px] w-full rounded-xl border border-gray-200 bg-white"
        />
      ) : (
        <div className="flex h-[300px] w-full flex-col items-center justify-center gap-4 rounded-xl border border-gray-200 bg-gradient-to-b from-[#fdf9f1] to-[#f5ecdb] px-6 text-center">
          <p className="text-lg font-semibold text-gray-950">{embed.title}</p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-full bg-gray-950 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800"
          >
            Open the chat here
          </button>
          <p className="max-w-md text-sm leading-6 text-gray-500">
            It loads from Hugging Face and can take a few seconds to start.
          </p>
        </div>
      )}
      <figcaption className="px-1 pt-3 text-sm leading-6 text-gray-500">
        {embed.note}{" "}
        <a
          href={embed.href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 transition hover:text-gray-950"
        >
          Open the chat in its own page
        </a>
        .
      </figcaption>
    </figure>
  );
}
