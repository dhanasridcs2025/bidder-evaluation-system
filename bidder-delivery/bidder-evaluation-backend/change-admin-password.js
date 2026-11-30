
const bcrypt = require("bcryptjs");
const readline = require("readline");
const prisma = require("./src/config/prisma");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function ask(question) {
    return new Promise(resolve => rl.question(question, resolve));
}

async function main() {
    try {
        const email = (await ask("Enter your Admin email: "))
            .trim()
            .toLowerCase();

        const newPassword = await ask("Enter your new password: ");

        if (!email || newPassword.length < 10) {
            throw new Error("Email is required and password must be at least 10 characters.");
        }

        const admin = await prisma.user.findUnique({
            where: { email }
        });

        if (!admin || admin.role !== "ADMIN") {
            throw new Error("Admin account not found.");
        }

        const passwordHash = await bcrypt.hash(newPassword, 12);

        await prisma.user.update({
            where: { id: admin.id },
            data: { passwordHash }
        });

        console.log("Admin password updated successfully!");
    } finally {
        rl.close();
        await prisma.$disconnect();
    }
}

main().catch(error => {
    console.error("Error:", error.message);
    process.exitCode = 1;
});
