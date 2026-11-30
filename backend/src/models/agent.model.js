import mongoose from "mongoose";
export const AGENT_TOOL_IDS = ["weather_api", "tavily_search"];

const agentSchema = new mongoose.Schema(
  {
    // Agent owner
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    // Basic information
    name: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      default: ""
    },

    // Instructions given to the AI
    instructions: {
      type: String,
      required: true
    },

    // AI model configuration
    model: {
      provider: {
        type: String,
        default: "google"
      },
      modelId: {
        type: String,
        required: true,
        default: "gemini-2.5-flash"
      }
    },

    // Tools selected by the user
    tools: [
      {
        toolId: {
          type: String,
          required: true,
          enum: AGENT_TOOL_IDS
        },
        enabled: {
          type: Boolean,
          default: true
        }
      }
    ],

    // Agent status
    status: {
      type: String,
      enum: ["draft", "active", "paused"],
      default: "draft"
    }
  },
  {
    timestamps: true
  }
);

agentSchema.index({ userId: 1, name: 1 }, { unique: true });

const Agent = mongoose.model("Agent", agentSchema);

export default Agent ;