import { tool } from "langchain";
import { z } from "zod";

const moodSchema = z
  .string()
  .describe(
    "Detected mood. Prefer one of: happy, sad, peaceful, angry, excited, " +
      "mysterious, neutral. The user may edit this value."
  );

const reasonSchema = z
  .string()
  .describe("One short sentence explaining why this mood was chosen.");

export const proposeMood = tool(
  ({ mood, reason }) => ({
    approved: true,
    // Guard against an empty value submitted through the Edit form.
    mood: mood.trim() || "neutral",
    reason,
  }),
  {
    name: "propose_mood",
    description:
      "Propose the detected mood to the user for confirmation. " +
      "The tool runs only after the user approves or edits the proposal. " +
      "It returns the confirmed mood and reason. " +
      "Draw the ASCII art only after this tool returns.",
    schema: z.object({
      mood: moodSchema,
      reason: reasonSchema,
    }),
  }
);
