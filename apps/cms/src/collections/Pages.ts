import { CollectionConfig } from "payload/types";

export const Pages: CollectionConfig = {
  slug: "pages",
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
        { label: "Archived", value: "archived" },
      ],
      defaultValue: "draft",
    },
    {
      name: "content",
      type: "richText",
    },
    {
      name: "blocks",
      type: "array",
      fields: [
        { name: "type", type: "text", required: true },
        { name: "data", type: "json" },
      ],
    },
    { name: "publishedAt", type: "date" },
  ],
};