import { Router } from "express";
import * as analysisController from "./analysis.controller";
import { protect } from "../../middlewares/auth";

const router = Router();
router.use(protect);

router.post("/", analysisController.analyzeCall);
router.get("/", analysisController.getAllAnalyses);
router.get("/:id", analysisController.getAnalysis);

export default router;
