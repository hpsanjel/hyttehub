import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "./mongodb";
import { hashPassword } from "./auth";
import { parseDateOnly } from "./utils/dates";
import { calculateEqualSplit } from "./utils/money";
import { User } from "@/models/User";
import { Trip } from "@/models/Trip";
import { TripMember } from "@/models/TripMember";
import { Idea } from "@/models/Idea";
import { Poll } from "@/models/Poll";
import { PollVote } from "@/models/PollVote";
import { Discussion } from "@/models/Discussion";
import { Comment } from "@/models/Comment";
import { Meal } from "@/models/Meal";
import { Recipe } from "@/models/Recipe";
import { ShoppingItem } from "@/models/ShoppingItem";
import { Expense } from "@/models/Expense";
import { ExpenseSplit } from "@/models/ExpenseSplit";
import { Settlement } from "@/models/Settlement";
import { Task } from "@/models/Task";
import { Notification } from "@/models/Notification";
import { ActivityLog } from "@/models/ActivityLog";

async function runSeed() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Seed script must NEVER run in production!");
  }

  await connectDB();
  console.log("Connected to MongoDB. Seeding HytteHub development data...");

  const demoPasswordHash = await hashPassword("HytteDemo123!");

  const upsertUser = async (name: string, email: string) => {
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({
        name,
        email,
        passwordHash: demoPasswordHash,
        emailVerified: true,
        timezone: "Europe/Oslo",
      });
    }
    return user;
  };

  const astrid = await upsertUser("Astrid Lindqvist", "astrid@hyttehub.demo");
  const henrik = await upsertUser("Henrik Solberg", "henrik@hyttehub.demo");
  const ingrid = await upsertUser("Ingrid Haugen", "ingrid@hyttehub.demo");
  const lars = await upsertUser("Lars Bakken", "lars@hyttehub.demo");

  // Avoid duplicating the demo trip if already seeded
  const existingTrip = await Trip.findOne({
    name: "Påske på Geilo Hytte",
    ownerId: astrid._id,
  });

  if (existingTrip) {
    console.log("Demo trip already exists:", existingTrip._id.toString());
    await mongoose.disconnect();
    return;
  }

  const trip = await Trip.create({
    name: "Påske på Geilo Hytte",
    destination: "Geilo, Norway",
    description:
      "Easter ski cabin weekend at Ustedalen. Bring warm wool layers, cross-country skis, and board games!",
    startDate: parseDateOnly("2027-03-25"),
    endDate: parseDateOnly("2027-03-28"),
    location: "Ustedalen Hyttegrend",
    address: "Ustedalsvegen 118, 3580 Geilo",
    ownerId: astrid._id,
    estimatedBudgetMinor: 1400000, // 14,000.00 NOK
    currency: "NOK",
    status: "confirmed",
  });

  await TripMember.insertMany([
    { tripId: trip._id, userId: astrid._id, role: "owner" },
    { tripId: trip._id, userId: henrik._id, role: "admin" },
    { tripId: trip._id, userId: ingrid._id, role: "member" },
    { tripId: trip._id, userId: lars._id, role: "viewer" },
  ]);

  const idea1 = await Idea.create({
    tripId: trip._id,
    authorId: henrik._id,
    title: "Cross-country ski loop to Prestholtseter",
    description: "14 km groomed trail with waffle stop at the mountain café.",
    category: "activities",
    status: "approved",
    likesCount: 3,
  });

  await Idea.create({
    tripId: trip._id,
    authorId: ingrid._id,
    title: "Board game tournament & Kvikk Lunsj tasting",
    description: "Bring Ticket to Ride and Catan for Saturday evening.",
    category: "entertainment",
    status: "proposed",
    likesCount: 2,
  });

  const poll = await Poll.create({
    tripId: trip._id,
    createdBy: astrid._id,
    title: "Saturday Night Main Dinner",
    description: "Vote on what we should cook together on Saturday evening.",
    pollType: "single_choice",
    options: [
      { id: "opt1", label: "Reinsdyrgryte (Reindeer Stew)" },
      { id: "opt2", label: "Taco Fredag / Lørdag" },
      { id: "opt3", label: "Baked Arctic Char" },
    ],
    anonymous: false,
    allowVoteChanges: true,
    totalVotesCount: 2,
  });

  await PollVote.insertMany([
    { tripId: trip._id, pollId: poll._id, userId: astrid._id, selectedOptionIds: ["opt1"] },
    { tripId: trip._id, pollId: poll._id, userId: henrik._id, selectedOptionIds: ["opt1"] },
  ]);

  const disc = await Discussion.create({
    tripId: trip._id,
    authorId: astrid._id,
    title: "Carpooling from Oslo on Thursday morning",
    content:
      "I have 3 seats in my EV leaving Majorstuen at 09:00. @Henrik and @Ingrid want to join?",
    category: "transport",
    pinned: true,
    replyCount: 1,
    lastActivityAt: new Date(),
  });

  await Comment.create({
    tripId: trip._id,
    targetType: "discussion",
    targetId: disc._id,
    authorId: henrik._id,
    content: "Count me in! I can bring the roof box for skis.",
  });

  const recipe = await Recipe.create({
    tripId: trip._id,
    title: "Classic Norwegian Reinsdyrgryte",
    description: "Creamy juniper berry stew served with mashed potatoes and lingonberries.",
    instructions: "Brown meat, simmer with mushrooms, cream, brunost slice, and juniper.",
    defaultServings: 4,
    ingredients: [
      { name: "Reindeer stew meat", quantity: 800, unit: "g" },
      { name: "Creme fraiche", quantity: 3, unit: "dl" },
      { name: "Potatoes", quantity: 1.2, unit: "kg" },
      { name: "Lingonberry jam", quantity: 1, unit: "jar" },
    ],
    dietaryTags: ["gluten_free"],
    allergyNotes: "Contains dairy (creme fraiche & brunost). Use oat cream for dairy-free.",
    createdBy: astrid._id,
  });

  const meal = await Meal.create({
    tripId: trip._id,
    date: parseDateOnly("2027-03-25"),
    mealType: "dinner",
    name: "Classic Norwegian Reinsdyrgryte",
    description: recipe.description,
    recipeId: recipe._id,
    ingredients: recipe.ingredients,
    baseServings: 4,
    servings: 4,
    estimatedCostMinor: 68000, // 680.00 NOK
    assignedCookId: astrid._id,
    dietaryTags: ["gluten_free"],
    allergyNotes: recipe.allergyNotes,
    status: "confirmed",
    createdBy: astrid._id,
  });

  await ShoppingItem.insertMany([
    {
      tripId: trip._id,
      name: "Reindeer stew meat",
      normalizedName: "reindeer stew meat",
      category: "meat",
      quantity: 800,
      unit: "g",
      estimatedPriceMinor: 39000,
      assignedTo: henrik._id,
      linkedMealId: meal._id,
      status: "pending",
      store: "Meny Geilo",
      createdBy: astrid._id,
    },
    {
      tripId: trip._id,
      name: "Kvikk Lunsj 4-pack",
      normalizedName: "kvikk lunsj 4-pack",
      category: "snacks",
      quantity: 3,
      unit: "pcs",
      estimatedPriceMinor: 12000,
      assignedTo: ingrid._id,
      status: "purchased",
      purchasedBy: ingrid._id,
      purchasedAt: new Date(),
      store: "Kiwi",
      createdBy: ingrid._id,
    },
  ]);

  const participantIds = [
    astrid._id.toString(),
    henrik._id.toString(),
    ingrid._id.toString(),
    lars._id.toString(),
  ];

  const cabinAmount = 640000; // 6400.00 NOK
  const cabinExpense = await Expense.create({
    tripId: trip._id,
    title: "Geilo Cabin Deposit",
    amountMinor: cabinAmount,
    currency: "NOK",
    paidBy: astrid._id,
    expenseDate: parseDateOnly("2027-03-01"),
    category: "accommodation",
    splitMethod: "equal",
    createdBy: astrid._id,
  });
  await ExpenseSplit.insertMany(
    calculateEqualSplit(cabinAmount, participantIds).map((s) => ({
      tripId: trip._id,
      expenseId: cabinExpense._id,
      userId: s.userId,
      amountMinor: s.amountMinor,
    }))
  );

  const groceryAmount = 92000; // 920.00 NOK
  const groceryExpense = await Expense.create({
    tripId: trip._id,
    title: "Firewood & Snacks",
    amountMinor: groceryAmount,
    currency: "NOK",
    paidBy: henrik._id,
    expenseDate: parseDateOnly("2027-03-20"),
    category: "food",
    splitMethod: "equal",
    createdBy: henrik._id,
  });
  await ExpenseSplit.insertMany(
    calculateEqualSplit(groceryAmount, participantIds).map((s) => ({
      tripId: trip._id,
      expenseId: groceryExpense._id,
      userId: s.userId,
      amountMinor: s.amountMinor,
    }))
  );

  await Settlement.create({
    tripId: trip._id,
    fromUserId: ingrid._id,
    toUserId: astrid._id,
    amountMinor: 100000, // 1000.00 NOK
    currency: "NOK",
    note: "Vipps partial cabin share",
    createdBy: ingrid._id,
  });

  await Task.insertMany([
    {
      tripId: trip._id,
      title: "Pick up cabin keys at Geilo Sentrum",
      assignedTo: henrik._id,
      createdBy: astrid._id,
      priority: "high",
      status: "todo",
      category: "booking",
      isPackingItem: false,
    },
    {
      tripId: trip._id,
      title: "Turn on cabin heat remotely",
      assignedTo: astrid._id,
      createdBy: astrid._id,
      priority: "medium",
      status: "completed",
      category: "general",
      isPackingItem: false,
      completedAt: new Date(),
    },
    {
      tripId: trip._id,
      title: "Wool blankets & extra towels",
      assignedTo: ingrid._id,
      createdBy: astrid._id,
      priority: "medium",
      status: "todo",
      category: "packing",
      isPackingItem: true,
      packed: false,
      quantity: 4,
    },
  ]);

  await Notification.create({
    userId: henrik._id,
    tripId: trip._id,
    actorId: astrid._id,
    type: "task_assigned",
    title: "New Task Assigned",
    message: 'Astrid assigned "Pick up cabin keys at Geilo Sentrum" to you.',
    link: `/trips/${trip._id.toString()}/tasks`,
    read: false,
  });

  await ActivityLog.insertMany([
    {
      tripId: trip._id,
      actorId: astrid._id,
      actorNameSnapshot: astrid.name,
      actionType: "trip_created",
      entityType: "trip",
      entityId: trip._id.toString(),
      description: `${astrid.name} created trip "${trip.name}"`,
    },
    {
      tripId: trip._id,
      actorId: henrik._id,
      actorNameSnapshot: henrik.name,
      actionType: "idea_created",
      entityType: "idea",
      entityId: idea1._id.toString(),
      description: `${henrik.name} proposed idea "${idea1.title}"`,
    },
    {
      tripId: trip._id,
      actorId: astrid._id,
      actorNameSnapshot: astrid.name,
      actionType: "expense_submitted",
      entityType: "expense",
      entityId: cabinExpense._id.toString(),
      description: `${astrid.name} recorded expense "Geilo Cabin Deposit" (6400.00 NOK)`,
    },
  ]);

  console.log("Seed complete! Demo login credentials:");
  console.log("  Owner:  astrid@hyttehub.demo / HytteDemo123!");
  console.log("  Admin:  henrik@hyttehub.demo / HytteDemo123!");
  console.log("  Member: ingrid@hyttehub.demo / HytteDemo123!");
  console.log("  Viewer: lars@hyttehub.demo   / HytteDemo123!");

  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
