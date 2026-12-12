import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://square.studio";
  const now = new Date();

  return [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/shop`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/college-edition`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${siteUrl}/customize`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${siteUrl}/bulk-orders`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
  ];
}
