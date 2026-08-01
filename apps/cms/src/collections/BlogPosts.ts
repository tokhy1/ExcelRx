import { CollectionConfig } from "payload/types";

export const BlogPosts: CollectionConfig = {
  slug: "blog-posts",
  admin: {
    useAsTitle: "title",
  },
  access: {
    read: () => true,
  },
  fields: [
    { name: "title", type: "text", required: true },
    { name: "slug", type: "text", required: true, unique: true },
    {
      name: "status",
      type: "select",
      options: [
        { label: "Draft", value: "draft" },
        { label: "Published", value: "published" },
      ],
      defaultValue: "draft",
    },
    { name: "excerpt", type: "textarea" },
    {
      name: "content",
      type: "richText",
    },
    { name: "publishedAt", type: "date" },
    { name: "readingTimeMinutes", type: "number" },
    {
      name: "category",
      type: "relationship",
      relationTo: "blog-categories",
    },
    {
      name: "tags",
      type: "array",
      fields: [{ name: "tag", type: "text" }],
    },
    {
      name: "featuredImage",
      type: "upload",
      relationTo: "media",
    },
  ],
};