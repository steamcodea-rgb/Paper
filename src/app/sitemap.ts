import type { MetadataRoute } from "next";
const siteUrl = "https://waraq.bmg-inc.web.id";
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: siteUrl, changeFrequency: "weekly", priority: 1 }];
}
