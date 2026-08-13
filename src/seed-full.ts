import { db } from "./db/index";
import {
  employees, attendance, leaveRequests, inventoryAssets,
  inventoryTickets, candidates, jobRequisitions, chatChannels,
  chatMessages, expenseClaims, notifications
} from "./db/schema";
import { count } from "drizzle-orm";

// 75 Employee Names
const NAMES = [
  "Riya Shah", "Kunal Mehta", "Ananya Iyer", "Devansh Patel",
  "Priya Nair", "Aarav Sharma", "Neha Joshi", "Rohan Verma",
  "Ishita Rao", "Siddharth Kapoor", "Meera Desai", "Arjun Malhotra",
  "Tanvi Bhatt", "Yash Trivedi", "Karan Oza", "Simran Kaur",
  "Aditya Sen", "Pooja Hegde", "Vikram Malhotra", "Sneha Kulkarni",
  "Rohit Saxena", "Kavya Reddy", "Abhinav Varma", "Rahul Deshmukh",
  "Tanmay Bhat", "Shreya Ghoshal", "Aman Gupta", "Varun Agarwal",
  "Preeti Simoes", "Sameer Nair", "Ishan Ganguly", "Shruti Hasan",
  "Nikhil Kamath", "Tarun Tahiliani", "Aditi Rao", "Gaurav Chaudhary",
  "Deepika Padukone", "Ranveer Singh", "Alia Bhatt", "Ranbir Kapoor",
  "Kiara Advani", "Siddharth Malhotra", "Kriti Sanon", "Kartik Aaryan",
  "Janhvi Kapoor", "Ishaan Khatter", "Ananya Panday", "Aditya Roy",
  "Tara Sutaria", "Vicky Kaushal", "Katrina Kaif", "Ayushmann Khurrana",
  "Tahira Kashyap", "Rajkummar Rao", "Patralekhaa Paul", "Bhumi Pednekar",
  "Sanya Malhotra", "Fatima Shaikh", "Vijay Varma", "Radhika Apte",
  "Pankaj Tripathi", "Manoj Bajpayee", "Nawazuddin Siddiqui", "Jaideep Ahlawat",
  "Shefali Shah", "Rasika Dugal", "Sobhita Dhulipala", "Jim Sarbh",
  "Vikrant Massey", "Kirti Kulhari", "Shweta Tripathi", "Ali Fazal",
  "Richa Chadha", "Pratik Gandhi", "Shreya Dhanwanthary", "Divyenndu Sharma"
];

const DEPTS = ["Engineering", "QA", "Design", "Product", "HR", "Finance", "IT Infra", "DevOps", "Sales"];
const LOCATIONS = ["Ahmedabad", "Pune", "Remote", "Bengaluru"];
const AVAILABLE_SHIFTS = ['9 AM', '10 AM', '11 AM', '1 PM', '4 PM', '9 PM'];
const DESIGNATIONS: { [key: string]: string } = {
  Engineering: "Software Engineer",
  QA: "QA Engineer",
  Design: "UI/UX Designer",
  Product: "Product Analyst",
  HR: "HR Executive",
  Finance: "Finance Executive",
  DevOps: "DevOps Engineer",
  Sales: "Sales Executive"
};
const INITIAL_HR_EXECUTIVES = ["Riya Shah", "Neha Joshi", "Priya Nair", "Tanvi Bhatt", "Ananya Iyer"];
const SKILLSET = ["React", "Node.js", "Angular", "Flutter", "QA Automation", "UI/UX", "DevOps", "AI/ML", "Product Management", "Python"];

import { RbacService } from "./services/RbacService";

async function runFullSeed() {
  console.log("==================================================");
  console.log("🌱 SEEDING COMPLETE MOCK DATASET INTO SUPABASE POSTGRESQL");
  console.log("==================================================");

  try {
    // 0. Seed RBAC, Tenant, Super Admin & Departments idempotently
    await RbacService.seedRbac();
    // 1. Seed Employees (75 records)
    console.log("1. Seeding 75 Employees...");
    const empRecords = NAMES.map((name, i) => {
      const dept = DEPTS[i % DEPTS.length];
      const joinOffset = [800, 40, 10, 400, 1200, 700, 25, 900, 300, 5, 600, 60, 1500, 200, 15, 1000][i % 16] + ((i * 13) % 250);
      const joinDate = new Date(Date.now() - joinOffset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const probationEnd = new Date(new Date(joinDate).getTime() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

      let status = "Active";
      if (joinOffset < 90) status = "Probation";
      if (i === 9) status = "On Notice";
      if (i === 13) status = "Confirmed";
      if (i === 14) status = "Draft";

      const cleanEmailName = name.toLowerCase().replace(/[^a-z0-9]/g, ".").replace(/\.+/g, ".");
      const deptCode = dept.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
      const formattedEmpId = `2026${deptCode}${String(i).padStart(4, "0")}`;

      return {
        empId: formattedEmpId,
        name,
        firstName: name.split(" ")[0],
        lastName: name.split(" ")[1] || "",
        gender: i % 2 === 0 ? "Male" : "Female",
        dob: `199${i % 9}-0${(i % 9) + 1}-1${i % 9}`,
        email: `${cleanEmailName}@esparkbiz.com`,
        phone: `+91 9${800000000 + i * 111111}`,
        dept,
        designation: DESIGNATIONS[dept] || "Specialist",
        location: LOCATIONS[i % LOCATIONS.length],
        manager: i < 2 ? "—" : NAMES[i % 16],
        empType: i % 5 === 0 ? "Contract" : "Full-Time",
        joiningDate: joinDate,
        probationEnd,
        status,
        salary: 45000 + ((i * 3500) % 60000),
        incrementDue: new Date(Date.now() + (20 + i * 15) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        shift: AVAILABLE_SHIFTS[i % AVAILABLE_SHIFTS.length],
        assignedHR: INITIAL_HR_EXECUTIVES[i % INITIAL_HR_EXECUTIVES.length],
        skills: [
          { tech: SKILLSET[i % SKILLSET.length], exp: 1 + (i % 6), level: ["Beginner", "Intermediate", "Advanced", "Expert"][i % 4] },
          { tech: SKILLSET[(i + 3) % SKILLSET.length], exp: 1 + ((i + 2) % 4), level: ["Intermediate", "Advanced"][i % 2] }
        ],
        education: [
          { qualification: "B.E. Computer Engineering", university: "GTU", year: 2015 + (i % 6), percentage: `${70 + (i % 20)}%` }
        ],
        experience: [],
        documents: [{ type: "Aadhar / Identity Card", status: "Verified", uploadDate: joinDate }],
        bank: { bankName: "HDFC Bank", account: `5010098${1000 + i}`, ifsc: "HDFC0001829", salaryMode: "Bank Transfer" },
        credentials: [{ name: "Corporate Email", username: `${cleanEmailName}@esparkbiz.com`, status: "Active" }],
        leaveBalance: { CL: 7, PL: 12, SL: 5, EL: 8, UPL: 0 }
      };
    });

    await db.insert(employees).values(empRecords).onConflictDoNothing();
    console.log("   ✅ 75 Employees seeded successfully.");

    // 2. Seed Attendance Records
    console.log("2. Seeding Attendance History...");
    const attRecords: any[] = [];
    const attStatuses = ["Present", "Present", "Present", "Late", "WFH", "Absent", "Leave", "Present", "Present", "Late"];

    for (let day = 1; day <= 16; day++) {
      const dayStr = day < 10 ? `0${day}` : `${day}`;
      const dateStr = `2026-07-${dayStr}`;

      for (let i = 0; i < 20; i++) {
        const st = attStatuses[(i + day) % attStatuses.length];
        attRecords.push({
          id: `ATT-HIST-${i + 1}-${dayStr}`,
          empId: i + 1,
          date: dateStr,
          status: st,
          checkIn: st === "Late" ? `09:${30 + (day % 25)}` : st !== "Leave" ? `08:${45 + (day % 15)}` : "—",
          checkOut: st !== "Leave" ? `18:${(day * 4) % 60}` : "—",
          breaks: st !== "Leave" ? [{ start: "13:00", end: "13:45" }] : [],
          totalHours: st !== "Leave" ? "8h 15m" : "—",
          totalBreakTime: st !== "Leave" ? "45m" : "0m",
          shift: "9 AM"
        });
      }
    }
    await db.insert(attendance).values(attRecords).onConflictDoNothing();
    console.log("   ✅ Attendance history seeded successfully.");

    // 3. Seed Leave Requests
    console.log("3. Seeding Leave Requests...");
    await db.insert(leaveRequests).values([
      { id: "LV-76A", empId: 1, type: "Casual Leave", from: "2026-07-20", to: "2026-07-21", days: 2, reason: "Family function in native place", status: "Pending", appliedDate: "2026-07-15" },
      { id: "LV-89B", empId: 4, type: "Sick Leave", from: "2026-07-18", to: "2026-07-18", days: 1, reason: "Sudden high fever and cold", status: "Pending", appliedDate: "2026-07-17" },
      { id: "LV-12C", empId: 7, type: "Privilege Leave", from: "2026-07-25", to: "2026-07-29", days: 5, reason: "Pre-planned family vacation", status: "Pending", appliedDate: "2026-07-14" },
      { id: "LV-34D", empId: 2, type: "Casual Leave", from: "2026-07-10", to: "2026-07-10", days: 1, reason: "Personal bank related work", status: "Approved", appliedDate: "2026-07-08" },
      { id: "LV-56E", empId: 9, type: "Sick Leave", from: "2026-07-05", to: "2026-07-06", days: 2, reason: "Viral infection", status: "Rejected", appliedDate: "2026-07-03" }
    ]).onConflictDoNothing();
    console.log("   ✅ Leave Requests seeded.");

    // 4. Seed Inventory Assets & Tickets
    console.log("4. Seeding Inventory Assets & Tickets...");
    await db.insert(inventoryAssets).values([
      { id: "ASSET-101", type: "CPU", modelName: "AMD Ryzen 9 7950X Workstation", serialNumber: "RYZ9-7950X-2024A", assignedTo: 1, assignedBy: "Yash Trivedi", assignedDate: "2026-01-10", condition: "Brand New / Sealed", specs: "16-Core 5.7GHz CPU, 64GB DDR5 RAM, 2TB NVMe Gen4 SSD", accessories: "Dual Power Cable, DisplayPort 1.4", location: "Ahmedabad HQ - Bay 1 Desk 04", assignmentType: "Permanent Allocation", hardwareNotes: "Initial developer workstation allocated with admin privileges." },
      { id: "ASSET-102", type: "MONITOR", modelName: "Dell UltraSharp 27\" 4K", serialNumber: "DELL-U2723QE-991A", assignedTo: 1, assignedBy: "Yash Trivedi", assignedDate: "2026-01-10", condition: "Good Condition", specs: "4K IPS USB-C Hub Monitor 60Hz HDR400", accessories: "USB-C 90W PD Cable, HDMI 2.1", location: "Ahmedabad HQ - Bay 1 Desk 04", assignmentType: "Permanent Allocation", hardwareNotes: "Calibrated color profile loaded for UI engineering." },
      { id: "ASSET-103", type: "KEYBOARD", modelName: "Keychron K2 Mechanical TKL", serialNumber: "K2-84KEY-RGB-0092", assignedTo: 2, assignedBy: "Devansh Patel", assignedDate: "2026-03-05", condition: "Good Condition", specs: "Wireless/Wired Gateron Brown Switches RGB", accessories: "Braided Type-C Cable", location: "Ahmedabad HQ - Bay 2 Desk 08", assignmentType: "Permanent Allocation", hardwareNotes: "Sanitized and checked switches." },
      { id: "ASSET-104", type: "MOUSE", modelName: "Logitech MX Master 3S Wireless", serialNumber: "MX-3S-WRLS-8812", assignedTo: 2, assignedBy: "Devansh Patel", assignedDate: "2026-03-05", condition: "Good Condition", specs: "8000 DPI Silent Click MagSpeed Wheel", accessories: "Logi Bolt USB Receiver", location: "Ahmedabad HQ - Bay 2 Desk 08", assignmentType: "Permanent Allocation", hardwareNotes: "Battery holding 100% charge." },
      { id: "ASSET-105", type: "GPU", modelName: "ASUS ROG Strix RTX 4080 16GB", serialNumber: "RTX4080-ROG-O16G", assignedTo: 3, assignedBy: "Yash Trivedi", assignedDate: "2026-02-14", condition: "Brand New / Sealed", specs: "16GB GDDR6X 2610MHz OC Edition", accessories: "12VHPWR Adapter Cable", location: "Ahmedabad HQ - Bay 3 Desk 12", assignmentType: "Project Specific", hardwareNotes: "Approved for AI/ML local model acceleration testing." }
    ]).onConflictDoNothing();

    await db.insert(inventoryTickets).values([
      { id: "TK-101", assetId: "ASSET-102", empId: 1, issue: "Flickering screen when charging via type-C cable", priority: "High", status: "Pending", raisedDate: "2026-07-10" },
      { id: "TK-102", assetId: "ASSET-104", empId: 2, issue: "Double-click hardware failure on left switch", priority: "Medium", status: "Pending", raisedDate: "2026-07-14" },
      { id: "TK-103", assetId: "ASSET-105", empId: 3, issue: "Slight coil whine under sustained Blender renders", priority: "Low", status: "Resolved", raisedDate: "2026-07-01" }
    ]).onConflictDoNothing();
    console.log("   ✅ Inventory Assets & Tickets seeded.");

    // 5. Seed Job Requisitions & Candidates (ATS)
    console.log("5. Seeding ATS Candidates & Job Requisitions...");
    await db.insert(jobRequisitions).values([
      { id: "REQ-101", title: "Senior React Developer", department: "Engineering", location: "Ahmedabad HQ", hiringManager: "Siddharth Kapoor", recruiter: "Riya Shah", openingsCount: 3, filledCount: 1, budgetRange: "₹14,00,000 - ₹18,00,000 PA", status: "Active", createdDate: "2026-06-15", experienceRequired: "4 - 6 Years", description: "React & TypeScript Architect for state management and optimization.", requiredSkills: ["React", "TypeScript", "Tailwind CSS"] },
      { id: "REQ-102", title: "UI/UX Designer", department: "Design", location: "Ahmedabad HQ", hiringManager: "Ananya Iyer", recruiter: "Riya Shah", openingsCount: 2, filledCount: 0, budgetRange: "₹8,00,000 - ₹12,00,000 PA", status: "Active", createdDate: "2026-06-20", experienceRequired: "2 - 4 Years", description: "Design intuitive enterprise SaaS interfaces.", requiredSkills: ["Figma", "Design Systems"] }
    ]).onConflictDoNothing();

    await db.insert(candidates).values([
      { id: "CAN-001", name: "Karan Desai", email: "karan.desai@example.com", phone: "+91 98765 43210", position: "UI/UX Designer", experience: "3 Years", status: "Interviewing", pipelineStage: "HR Screening", location: "Ahmedabad, Gujarat", currentCompany: "PixelCraft Design Studio", noticePeriod: "30 Days", currentCtc: "₹6.5 LPA", expectedCtc: "₹9.5 LPA", source: "LinkedIn", rating: 4, skills: ["Figma", "Design Systems"], jobReqId: "REQ-102" },
      { id: "CAN-002", name: "Megha Sharma", email: "megha.sharma@example.com", phone: "+91 98123 45678", position: "Senior React Developer", experience: "5 Years", status: "Cleared", pipelineStage: "Offer Stage", location: "Bengaluru", currentCompany: "TechSolutions Ltd", noticePeriod: "15 Days", currentCtc: "₹12.0 LPA", expectedCtc: "₹16.0 LPA", source: "Employee Referral", rating: 5, skills: ["React", "TypeScript", "Redux"], jobReqId: "REQ-101" }
    ]).onConflictDoNothing();
    console.log("   ✅ ATS Requisitions & Candidates seeded.");

    // 6. Seed Expense Claims
    console.log("6. Seeding Expense Claims...");
    await db.insert(expenseClaims).values([
      { id: "EXP-901", empId: 3, category: "Travel", amount: 2400, date: "2026-07-12", description: "Cab fare to client office for project review", status: "Pending" },
      { id: "EXP-902", empId: 6, category: "Internet/Wifi", amount: 1200, date: "2026-07-10", description: "Reimbursement for broadband connection (WFH)", status: "Pending" },
      { id: "EXP-903", empId: 10, category: "Client Meeting", amount: 3600, date: "2026-07-08", description: "Lunch hosted for external product auditing team", status: "Approved" }
    ]).onConflictDoNothing();

    // 7. Seed Chat Channels & Messages
    console.log("7. Seeding Realtime Chat Channels & Messages...");
    await db.insert(chatChannels).values([
      { id: "group-general", type: "group", name: "📢 General Announcements", description: "Company-wide updates & general chatter", createdById: 1, memberIds: [1, 2, 3, 4, 5], dept: "All", isPrivate: false, createdAt: "2026-01-01" },
      { id: "group-engineering", type: "group", name: "💻 Engineering & Tech", description: "Sprint planning and tech syncs", createdById: 1, memberIds: [1, 2, 4], dept: "Engineering", isPrivate: false, createdAt: "2026-01-05" }
    ]).onConflictDoNothing();

    await db.insert(chatMessages).values([
      { id: "msg-101", channelId: "group-general", senderId: 1, senderName: "Riya Shah", senderRole: "Employee", text: "Welcome to the real-time HRMS enterprise workspace chat!", timestamp: "09:00 AM" },
      { id: "msg-102", channelId: "group-general", senderId: 2, senderName: "Siddharth Kapoor", senderRole: "Employee", text: "Great initiative! Realtime communication is now active.", timestamp: "09:05 AM" }
    ]).onConflictDoNothing();

    // 8. Seed Notifications
    console.log("8. Seeding System Notifications...");
    await db.insert(notifications).values([
      { id: "NOT-001", title: "Leave request pending", message: "Kunal Mehta applied for Casual Leave", module: "Leave", priority: "Medium", read: false, date: "Today" },
      { id: "NOT-002", title: "Expense claim awaiting action", message: "Devansh Patel submitted a WFH internet claim", module: "Expense", priority: "Medium", read: false, date: "Today" },
      { id: "NOT-003", title: "Probation ending soon", message: "3 team members complete their probation period in 15 days", module: "Employee", priority: "High", read: false, date: "Today" }
    ]).onConflictDoNothing();

    console.log("\n==================================================");
    console.log("🎉 ALL MOCK DATA SEEDED INTO SUPABASE POSTGRESQL!");
    console.log("==================================================");
    process.exit(0);
  } catch (error: any) {
    console.error("❌ Full Seeding Error:", error.message);
    process.exit(1);
  }
}

runFullSeed();
