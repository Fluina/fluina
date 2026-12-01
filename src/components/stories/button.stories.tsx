import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  Button,
  buttonDefaults,
  buttonVariants,
} from "@/components/parts/button";

const meta = {
  title: "Components/Button",
  component: Button,
  args: {
    children: "Button",
    ripple: buttonDefaults.ripple,
  },
  argTypes: {
    ripple: {
      control: "boolean",
    },
    shape: {
      control: "select",
      options: Object.keys(buttonVariants.variants.shape),
    },
    color: {
      control: "select",
      options: Object.keys(buttonVariants.variants.color),
    },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    ripple: buttonDefaults.ripple,
  },
};
