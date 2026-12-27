import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, tools } from "@/db/schema";

type Pricing = "free" | "paid" | "freemium";

const CATEGORIES = [
  { slug: "chatbots", name: "Chatbots & Assistants", icon: "chat", description: "Conversational AI assistants for answering questions, brainstorming and everyday tasks." },
  { slug: "image-generation", name: "Image Generation", icon: "image", description: "Create images, art and visuals from text prompts." },
  { slug: "video", name: "Video", icon: "video", description: "Generate and edit video with AI." },
  { slug: "audio-music", name: "Audio & Music", icon: "audio", description: "Voice synthesis, transcription, music generation and audio editing." },
  { slug: "writing", name: "Writing", icon: "writing", description: "AI writing, editing and translation tools." },
  { slug: "coding", name: "Coding", icon: "code", description: "AI pair programmers, code editors and developer tools." },
  { slug: "productivity", name: "Productivity", icon: "productivity", description: "Notes, meetings and workflow tools powered by AI." },
  { slug: "research", name: "Research", icon: "research", description: "Search engines and research assistants that cite their sources." },
  { slug: "design", name: "Design", icon: "design", description: "AI-assisted graphic and product design." },
  { slug: "marketing", name: "Marketing", icon: "marketing", description: "AI copywriting and marketing content tools." },
  { slug: "data-analytics", name: "Data & ML Platforms", icon: "data", description: "Platforms for models, datasets and machine-learning workflows." },
];

const TOOLS: { name: string; url: string; domain: string; cat: string; pricing: Pricing; featured?: boolean; short: string; long: string }[] = [
  { name: "ChatGPT", url: "https://chatgpt.com", domain: "chatgpt.com", cat: "chatbots", pricing: "freemium", featured: true, short: "OpenAI's conversational assistant for writing, analysis, coding and everyday questions.", long: "ChatGPT is a conversational AI assistant from OpenAI. It can answer questions, draft and edit text, help write and debug code, summarise documents and brainstorm ideas. A free tier is available, with paid plans that unlock more capable models and higher usage limits." },
  { name: "Claude", url: "https://claude.ai", domain: "claude.ai", cat: "chatbots", pricing: "freemium", featured: true, short: "Anthropic's AI assistant for thoughtful writing, analysis, coding and long-document work.", long: "Claude is an AI assistant built by Anthropic. It is commonly used for writing, summarising and analysing long documents, coding help and general question answering. It offers a free tier and paid plans with higher usage limits." },
  { name: "Google Gemini", url: "https://gemini.google.com", domain: "gemini.google.com", cat: "chatbots", pricing: "freemium", short: "Google's multimodal AI assistant that works across text, images and Google services.", long: "Gemini is Google's AI assistant. It can chat, write, reason about images and integrate with Google products. A free version is available, with paid subscriptions offering more advanced models and features." },
  { name: "Midjourney", url: "https://www.midjourney.com", domain: "midjourney.com", cat: "image-generation", pricing: "paid", featured: true, short: "A popular AI image generator known for stylised, high-quality artwork from text prompts.", long: "Midjourney generates images from text descriptions and is widely used by artists, designers and hobbyists for concept art and illustration. Access is through paid subscription plans." },
  { name: "Leonardo.Ai", url: "https://leonardo.ai", domain: "leonardo.ai", cat: "image-generation", pricing: "freemium", short: "Generate game assets, concept art and product visuals with fine-grained creative controls.", long: "Leonardo.Ai is an image generation platform with model selection, upscaling and editing tools aimed at creators and game artists. It offers a free daily allowance and paid plans for more usage." },
  { name: "Canva", url: "https://www.canva.com", domain: "canva.com", cat: "design", pricing: "freemium", short: "Online design suite with built-in AI features for images, text and presentations.", long: "Canva is a browser-based design platform for social posts, presentations, documents and more. Its AI features include image generation, background removal and writing assistance. A free plan is available alongside paid tiers." },
  { name: "Runway", url: "https://runwayml.com", domain: "runwayml.com", cat: "video", pricing: "freemium", short: "AI creative suite for generating and editing video from text, images and clips.", long: "Runway provides generative video models and editing tools for filmmakers and creators, including text-to-video and image-to-video. It has a limited free plan and paid subscriptions." },
  { name: "Pika", url: "https://pika.art", domain: "pika.art", cat: "video", pricing: "freemium", short: "Turn text prompts and images into short AI-generated video clips.", long: "Pika is a generative video platform for creating short animated clips from prompts or images. It offers free credits and paid plans for more generations." },
  { name: "Synthesia", url: "https://www.synthesia.io", domain: "synthesia.io", cat: "video", pricing: "paid", short: "Create presenter-style videos with AI avatars and voices, without cameras or studios.", long: "Synthesia lets teams produce training, onboarding and marketing videos using AI avatars and text-to-speech in many languages. It is sold through paid subscription plans." },
  { name: "ElevenLabs", url: "https://elevenlabs.io", domain: "elevenlabs.io", cat: "audio-music", pricing: "freemium", featured: true, short: "Realistic AI text-to-speech, voice cloning and dubbing in many languages.", long: "ElevenLabs offers lifelike speech synthesis, voice cloning and dubbing tools for creators, publishers and developers. A free tier is available with paid plans for higher volumes and commercial use." },
  { name: "Suno", url: "https://suno.com", domain: "suno.com", cat: "audio-music", pricing: "freemium", short: "Generate complete songs with vocals and instruments from a text prompt.", long: "Suno creates music from text descriptions, including lyrics, vocals and instrumentation. It provides a free daily allowance and paid plans with more generations." },
  { name: "Otter.ai", url: "https://otter.ai", domain: "otter.ai", cat: "productivity", pricing: "freemium", short: "AI meeting assistant that records, transcribes and summarises conversations.", long: "Otter.ai joins your meetings to produce live transcripts, summaries and action items. A basic free plan is available, with paid plans for more transcription time and team features." },
  { name: "Notion", url: "https://www.notion.com", domain: "notion.com", cat: "productivity", pricing: "freemium", short: "Connected workspace for notes, docs and projects with built-in AI assistance.", long: "Notion combines notes, documents, databases and project management in one workspace, with AI features for writing, summarising and searching your content. It has a free plan and paid tiers." },
  { name: "Grammarly", url: "https://www.grammarly.com", domain: "grammarly.com", cat: "writing", pricing: "freemium", short: "AI writing assistant that checks grammar, clarity and tone as you type.", long: "Grammarly reviews your writing for grammar, spelling, clarity and tone across the web and desktop apps, and offers generative AI suggestions on paid plans. A free version covers basic checks." },
  { name: "DeepL", url: "https://www.deepl.com", domain: "deepl.com", cat: "writing", pricing: "freemium", short: "High-quality AI translation and writing assistance for dozens of languages.", long: "DeepL is a neural machine translation service with document translation and a writing assistant. The free version has usage limits, while paid plans add higher limits and more features." },
  { name: "Jasper", url: "https://www.jasper.ai", domain: "jasper.ai", cat: "marketing", pricing: "paid", short: "AI marketing platform for creating on-brand copy and content at scale.", long: "Jasper helps marketing teams generate and manage campaign content such as ads, blogs and emails while keeping a consistent brand voice. It is offered via paid subscription plans." },
  { name: "Perplexity", url: "https://www.perplexity.ai", domain: "perplexity.ai", cat: "research", pricing: "freemium", featured: true, short: "AI answer engine that searches the web and cites its sources.", long: "Perplexity combines web search with large language models to give conversational answers with linked citations. It has a free tier and a paid plan with more advanced features and higher limits." },
  { name: "Cursor", url: "https://cursor.com", domain: "cursor.com", cat: "coding", pricing: "freemium", featured: true, short: "AI-first code editor that understands your codebase and edits code with you.", long: "Cursor is a code editor built around AI, offering codebase-aware chat, autocomplete and multi-file edits. A free plan is available, with paid plans for heavier usage." },
  { name: "GitHub Copilot", url: "https://github.com/features/copilot", domain: "github.com", cat: "coding", pricing: "freemium", short: "AI pair programmer that suggests code and answers questions inside your editor.", long: "GitHub Copilot offers inline code completion, chat and agent-style help inside popular IDEs. It has a limited free plan and paid plans for individuals, teams and enterprises." },
  { name: "Replit", url: "https://replit.com", domain: "replit.com", cat: "coding", pricing: "freemium", short: "Browser-based development environment with an AI agent that can build and deploy apps.", long: "Replit is an online IDE and hosting platform with AI assistance for writing, debugging and deploying software. It has a free starter plan and paid plans for more compute and AI usage." },
  { name: "Hugging Face", url: "https://huggingface.co", domain: "huggingface.co", cat: "data-analytics", pricing: "freemium", short: "The open platform for sharing machine-learning models, datasets and demo apps.", long: "Hugging Face hosts a huge collection of open models, datasets and Spaces demos, plus libraries for training and deploying ML. Browsing and hosting basics are free, with paid compute and enterprise options." },
];

export async function seedIfEmpty() {
  const [{ c }] = await db.select({ c: count() }).from(categories);
  const [{ t }] = await db.select({ t: count() }).from(tools);
  if (c > 0 || t > 0) return;

  await db.insert(categories).values(CATEGORIES);
  const cats = await db.select().from(categories);
  const catId = (slug: string) => cats.find((x) => x.slug === slug)!.id;
  const now = Date.now();

  await db.insert(tools).values(
    TOOLS.map((x, i) => ({
      slug: x.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      name: x.name,
      websiteUrl: x.url,
      shortDescription: x.short,
      description: x.long,
      categoryId: catId(x.cat),
      pricing: x.pricing,
      logoUrl: `https://www.google.com/s2/favicons?domain=${x.domain}&sz=128`,
      status: "approved" as const,
      isFeatured: !!x.featured,
      publishedAt: new Date(now - i * 36 * 3600_000),
    })),
  );
  console.log(`[seed] inserted ${CATEGORIES.length} categories and ${TOOLS.length} tools`);
  void eq;
}
