import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://square.studio";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/shop", "/collections", "/college-edition", "/customize", "/bulk-orders"],
        disallow: ["/admin", "/account", "/checkout", "/cart"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
