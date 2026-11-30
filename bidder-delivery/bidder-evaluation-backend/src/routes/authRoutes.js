const router = require("express").Router();
const controller = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");
router.post("/login", controller.login);
router.post("/logout", authenticate, controller.logout);
router.get("/profile", authenticate, controller.profile);
module.exports = router;
