const router = require("express").Router();
const c = require("../controllers/configController");
const { authenticate, authorize } = require("../middleware/auth");
router.use(authenticate);
router.get("/header", c.getHeader);
router.put("/header", authorize("ADMIN"), c.updateHeader);
router.get("/disclaimer", c.getDisclaimer);
router.put("/disclaimer", authorize("ADMIN"), c.updateDisclaimer);
module.exports = router;
