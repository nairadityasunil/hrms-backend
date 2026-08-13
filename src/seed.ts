import { db } from "./db/index";
import {
  employees, attendance, leaveRequests, inventoryAssets,
  inventoryTickets, candidates, jobRequisitions, chatChannels,
  chatMessages, expenseClaims, notifications
} from "./db/schema";
import { count } from "drizzle-orm";
import { RbacService } from "./services/RbacService";

async function seed() {
  console.log("--------------------------------------------------");
  console.log("🌱 SEEDING INITIAL HRMS DATA INTO SUPABASE DATABASE");
  console.log("--------------------------------------------------");

  try {
    // 1. Seed RBAC, Tenant, Super Admin & Departments idempotently
    await RbacService.seedRbac();

    // Check if employees table is already populated beyond Super Admin
    const empCount = await db.select({ value: count() }).from(employees);
    if (empCount[0].value > 1) {
      console.log(`ℹ️ Database already contains ${empCount[0].value} employee records. Skipping duplicate employee seeding.`);
      process.exit(0);
    }

    console.log("Inserting initial workforce employee records...");
    await db.insert(employees).values([
      {
        empId: "2026ADM0000",
        name: "Super Admin",
        firstName: "Super",
        lastName: "Admin",
        gender: "Male",
        dob: "1990-01-01",
        email: "superadmin@esparkbiz.com",
        phone: "+91 99999 00000",
        dept: "Administration",
        designation: "Super Administrator",
        location: "Ahmedabad",
        manager: "Board",
        empType: "Full-Time",
        joiningDate: "2020-01-01",
        probationEnd: "2020-06-01",
        status: "Active",
        salary: 2500000,
        incrementDue: "2027-01-01",
        shift: "9 AM",
        assignedHR: "HR Executive",
        skills: [{ tech: "Security", exp: 10, level: "Expert" }],
        education: [],
        experience: [],
        documents: [],
        bank: { bankName: "HDFC Bank", account: "50100000000", ifsc: "HDFC0001829", salaryMode: "Bank Transfer" },
        credentials: [],
        leaveBalance: { CL: 12, PL: 15, SL: 10, EL: 15, UPL: 0 }
      },
      {
        empId: "2026HR0001",
        name: "Riya Shah",
        firstName: "Riya",
        lastName: "Shah",
        gender: "Female",
        dob: "1994-05-12",
        email: "riya.shah@organization.com",
        phone: "+91 98765 43210",
        dept: "Human Resources",
        designation: "Senior HR Executive",
        location: "Ahmedabad",
        manager: "Super Admin",
        empType: "Full-Time",
        joiningDate: "2021-06-15",
        probationEnd: "2021-12-15",
        status: "Active",
        salary: 1250000,
        incrementDue: "2026-10-01",
        shift: "9 AM",
        assignedHR: "HR Executive",
        skills: [{ tech: "HR Management", exp: 5, level: "Expert" }],
        education: [{ qualification: "MBA HR", university: "GTU", year: 2016, percentage: "84%" }],
        experience: [],
        documents: [],
        bank: { bankName: "HDFC Bank", account: "5010023910291", ifsc: "HDFC0001829", salaryMode: "Bank Transfer" },
        credentials: [],
        leaveBalance: { CL: 7, PL: 12, SL: 5, EL: 8, UPL: 0 }
      },
      {
        empId: "2026DEV0001",
        name: "Siddharth Kapoor",
        firstName: "Siddharth",
        lastName: "Kapoor",
        gender: "Male",
        dob: "1992-09-28",
        email: "siddharth.k@organization.com",
        phone: "+91 98123 76543",
        dept: "Product",
        designation: "Lead Product Manager",
        location: "Bengaluru",
        manager: "Yash Raval",
        empType: "Full-Time",
        joiningDate: "2020-03-10",
        probationEnd: "2020-09-10",
        status: "Active",
        salary: 1850000,
        incrementDue: "2026-09-01",
        shift: "10 AM",
        assignedHR: "HR Executive",
        skills: [{ tech: "Product Strategy", exp: 7, level: "Expert" }],
        education: [{ qualification: "MBA Tech", university: "NMIMS", year: 2015, percentage: "88%" }],
        experience: [],
        documents: [{ type: "PAN Card", status: "Verified", uploadDate: "2020-03-10" }],
        bank: { bankName: "ICICI Bank", account: "000401928312", ifsc: "ICIC0000004", salaryMode: "Bank Transfer" },
        credentials: [{ name: "Jira Access", username: "siddharth.k", status: "Active" }],
        leaveBalance: { CL: 5, PL: 10, SL: 4, EL: 6, UPL: 0 }
      }
    ]);

    console.log("Inserting initial inventory assets & tickets...");
    await db.insert(inventoryAssets).values([
      {
        id: "ASSET-101",
        type: "CPU",
        modelName: "MacBook Pro M3 Max 16-inch",
        serialNumber: "C02G1092M3X",
        assignedTo: 1,
        assignedBy: "SysAdmin",
        assignedDate: "2021-06-15",
        condition: "Brand New / Sealed",
        specs: "M3 Max 16-Core, 36GB RAM, 1TB SSD",
        accessories: "140W Charger, MagSafe Cable",
        location: "Ahmedabad HQ - Bay 4 Desk 12"
      },
      {
        id: "ASSET-102",
        type: "MONITOR",
        modelName: "Dell UltraSharp 27 4K (U2723QE)",
        serialNumber: "DELL-U27-9921",
        assignedTo: 1,
        assignedBy: "SysAdmin",
        assignedDate: "2021-06-15",
        condition: "Good Condition",
        specs: "4K IPS USB-C Hub Monitor",
        accessories: "DisplayPort Cable, USB-C Cable",
        location: "Ahmedabad HQ - Bay 4 Desk 12"
      }
    ]);

    await db.insert(inventoryTickets).values([
      {
        id: "TICK-901",
        assetId: "ASSET-101",
        empId: 1,
        issue: "Trackpad occasionally unresponsive during high load",
        priority: "Medium",
        status: "Pending",
        raisedDate: "2026-07-22"
      }
    ]);

    console.log("Inserting initial leave requests...");
    await db.insert(leaveRequests).values([
      {
        id: "LV-301",
        empId: 1,
        type: "Casual Leave",
        from: "2026-07-28",
        to: "2026-07-29",
        days: 2,
        reason: "Personal family commitment",
        status: "Pending",
        appliedDate: "2026-07-22"
      }
    ]);

    console.log("Inserting initial chat channel & messages...");
    await db.insert(chatChannels).values([
      {
        id: "channel-general",
        type: "group",
        name: "📢 General Announcements",
        description: "Company-wide updates & general chatter",
        createdById: 1,
        memberIds: [1, 2],
        dept: "All",
        isPrivate: false,
        createdAt: "2026-01-01"
      }
    ]);

    await db.insert(chatMessages).values([
      {
        id: "msg-101",
        channelId: "channel-general",
        senderId: 1,
        senderName: "Riya Shah",
        senderRole: "Employee",
        text: "Good morning team! Standup in 10 minutes.",
        timestamp: "09:00"
      }
    ]);

    console.log("Inserting initial notifications...");
    await db.insert(notifications).values([
      {
        id: "NOTIF-101",
        title: "System Update Complete",
        message: "HRMS Enterprise Core API migrated to Drizzle ORM + Supabase PostgreSQL.",
        module: "System",
        priority: "High",
        read: false,
        date: new Date().toISOString().slice(0, 10)
      }
    ]);

    console.log("✅ SEEDING COMPLETED SUCCESSFULLY!");
    process.exit(0);
  } catch (error: any) {
    console.error("❌ Seeding Error:", error.message);
    process.exit(1);
  }
}

seed();
