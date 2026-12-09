
import dotenv from "dotenv";
import mongoose from "mongoose";
import User from "./models/User.js";
import readline from "node:readline/promises";

dotenv.config();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const resetPassword = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const email = "nikita.test@example.com";

    const user = await User.findOne({ email });

    if (!user) {
      console.log("Test user not found.");
      return;
    }

    const newPassword = await rl.question(
      "Enter a new test password (input will be visible): "
    );

    if (newPassword.length < 8) {
      console.log("Password must contain at least 8 characters.");
      return;
    }

    user.password = newPassword;
    await user.save();

    console.log("Test account password updated successfully.");

  } catch (error) {
    console.error("Password reset failed:", error.message);
  } finally {
    rl.close();
    await mongoose.disconnect();
  }
};

resetPassword();
