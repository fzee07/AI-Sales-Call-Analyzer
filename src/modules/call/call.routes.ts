import { Router } from "express";
import multer from "multer";
import * as callController from "./call.controller";
import { protect } from "../../middlewares/auth";

const router = Router();

// 25MB max — Whisper supports up to 25MB audio files
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

router.use(protect);

router.post("/", upload.single("audio"), callController.uploadCall);
router.get("/", callController.getAllCalls);
router.get("/:id", callController.getCall);
router.delete("/:id", callController.deleteCall);

export default router;
