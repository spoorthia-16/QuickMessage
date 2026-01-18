import express from "express";
import { protectRoute } from "../middleware/auth.js";
import { getMessages, getUsersForSidebar, markConversationAsSeen, markMessageasSeen, sendMessage } from "../controllers/messageController.js";


const messageRouter = express.Router();

messageRouter.get("/users",protectRoute, getUsersForSidebar);
messageRouter.get("/:id",protectRoute, getMessages);
messageRouter.put("/mark/:id",protectRoute, markMessageasSeen);
messageRouter.post("/send/:id",protectRoute,sendMessage);
messageRouter.put("/mark-conversation/:id",protectRoute,markConversationAsSeen);


export default messageRouter;