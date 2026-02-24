import { Response } from "express";
import * as callService from "./call.service";
import { AuthRequest } from "../../types";

export const uploadCall = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ success: false, message: "Please upload an audio file" });
      return;
    }

    const allowedTypes = ["audio/mpeg", "audio/wav", "audio/mp4", "audio/m4a", "audio/x-m4a", "audio/webm"];
    if (!allowedTypes.includes(req.file.mimetype)) {
      res.status(400).json({ success: false, message: "Supported formats: MP3, WAV, M4A, WebM" });
      return;
    }

    const call = await callService.uploadAndTranscribe(
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype,
      req.user!._id.toString()
    );

    res.status(201).json({
      success: true,
      message: "Call uploaded and transcribed",
      data: {
        id: call._id,
        fileName: call.originalFileName,
        duration: call.duration,
        transcriptLength: call.transcript.length,
        status: call.status,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAllCalls = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const calls = await callService.getUserCalls(req.user!._id.toString());
    res.status(200).json({ success: true, count: calls.length, data: calls });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getCall = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const call = await callService.getCallById(req.params.id as string, req.user!._id.toString());
    res.status(200).json({ success: true, data: call });
  } catch (error: any) {
    const code = error.message === "Call not found" ? 404 : 500;
    res.status(code).json({ success: false, message: error.message });
  }
};

export const deleteCall = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await callService.deleteCall(req.params.id as string, req.user!._id.toString());
    res.status(200).json({ success: true, message: "Call deleted" });
  } catch (error: any) {
    const code = error.message === "Call not found" ? 404 : 500;
    res.status(code).json({ success: false, message: error.message });
  }
};
