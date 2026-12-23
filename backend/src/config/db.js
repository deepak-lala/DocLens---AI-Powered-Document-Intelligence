import mongoose from "mongoose";

export async function connectDB() {
  const uri = process.env.MONGODB_URI?.trim() || "mongodb://localhost:27017/rag-app";
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    console.log("MongoDB connected");
  } catch (err) {
    throw new Error(
      `MongoDB connection failed. Verify MONGODB_URI in backend/.env and ensure MongoDB is reachable. (${err.message})`
    );
  }
}
