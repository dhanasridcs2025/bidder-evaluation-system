const router = require("express").Router();
const c = require("../controllers/userController");
const { authenticate, authorize } = require("../middleware/auth");
router.use(authenticate, authorize("ADMIN"));
router.post("/", c.create);
router.get("/", c.list);
router.put("/:id", c.update);
router.delete("/:id", c.remove);
module.exports = router;
