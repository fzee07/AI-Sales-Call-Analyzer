import { Response } from "express";
import * as analysisService from "./analysis.service";
import { AuthRequest } from "../../types";

export const analyzeCall = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { callId } = req.body;
    if (!callId) {
      res.status(400).json({ success: false, message: "Please provide callId" });
      return;
    }

    const analysis = await analysisService.analyzeCall(callId, req.user!._id.toString());

    res.status(201).json({
      success: true,
      message: "Call analyzed successfully",
      data: {
        id: analysis._id,
        totalScore: analysis.totalScore,
        overallSentiment: analysis.overallSentiment,
        objectionsFound: analysis.objections.length,
        segmentsAnalyzed: analysis.segments.length,
        followUpEmailSubject: analysis.followUpEmail?.subject || "",
      },
    });
  } catch (error: any) {
    const code = error.message.includes("not found") ? 404 : 500;
    res.status(code).json({ success: false, message: error.message });
  }
};

export const getAllAnalyses = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const analyses = await analysisService.getUserAnalyses(req.user!._id.toString());
    res.status(200).json({ success: true, count: analyses.length, data: analyses });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAnalysis = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const analysis = await analysisService.getAnalysisById(
      req.params.id as string,
      req.user!._id.toString()
    );
    res.status(200).json({ success: true, data: analysis });
  } catch (error: any) {
    const code = error.message === "Analysis not found" ? 404 : 500;
    res.status(code).json({ success: false, message: error.message });
  }
};
