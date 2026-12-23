import mongoose from "mongoose";

export async function connectDB() {
  const configured = process.env.MONGODB_URI?.trim();
  if (!configured && process.env.NODE_ENV === "production") {
    throw new Error(
      "MONGODB_URI is missing in production environment variables. Add it in your hosting dashboard (e.g., Render -> Environment) and redeploy."
    );
  }
  const uri = configured || "mongodb://localhost:27017/rag-app";
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    console.log("MongoDB connected");
  } catch (err) {
    throw new Error(
      `MongoDB connection failed. Verify MONGODB_URI in backend/.env and ensure MongoDB is reachable. (${err.message})`
    );
  }
}
