import type { ProjectEmbed } from "@/data/portfolioProjects";

/** A live demo hosted elsewhere, shown inside a project page. */
export default function ChatEmbed({ embed }: { embed: ProjectEmbed }) {
  return (
    <figure>
      <iframe
        src={embed.src}
        title={embed.title}
        loading="lazy"
        allow="clipboard-write"
        className="h-[820px] w-full rounded-xl border border-gray-200 bg-white"
      />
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
