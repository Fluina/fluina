import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Textarea } from "@/components/modules/textarea";

const meta = {
  title: "Components/Modules/Textarea",
  component: Textarea,
  args: {
    placeholder: "Place Holder…",
  },
  argTypes: {
    placeholder: {
      control: "text",
    },
  },
  parameters: {
    controls: {
      include: ["placeholder"],
    },
  },
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
