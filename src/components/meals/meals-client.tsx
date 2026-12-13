"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  UtensilsCrossed,
  Plus,
  ShoppingCart,
  ThumbsUp,
  AlertTriangle,
  ChefHat,
  Trash2,
  Check,
  BookOpen,
  MessageSquare,
  Loader2,
  Minus,
} from "lucide-react";
import {
  DIETARY_LABELS,
  MEAL_STATUSES,
  MEAL_TYPES,
  type DietaryLabel,
  type MealStatus,
  type MealType,
  type TripRole,
} from "@/constants";
import {
  approveMealAction,
  createMealAction,
  createRecipeAction,
  deleteMealAction,
  syncMealToShoppingAction,
  updateMealServingsAction,
} from "@/actions/food";
import { reactAction } from "@/actions/collaboration";
import { canEditOrDeleteOwnResource, canParticipate } from "@/lib/roles";
import { formatLabel } from "@/lib/utils";
import { formatDateOnly, toDateOnlyISO } from "@/lib/utils/dates";
import { formatCurrency } from "@/lib/utils/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { CloudinaryUploader } from "@/components/shared/cloudinary-uploader";
import { CommentThread } from "@/components/shared/comment-thread";

interface IngredientItem {
  name: string;
  quantity: number;
  unit: string;
}

export interface MealDTO {
  id: string;
  date: string;
  mealType: MealType;
  name: string;
  description: string;
  recipeId?: string;
  recipeInstructions: string;
  ingredients: IngredientItem[];
  baseServings: number;
  servings: number;
  estimatedCostMinor: number;
  assignedCook: { id: string; name: string } | null;
  dietaryTags: DietaryLabel[];
  allergyNotes: string;
  status: MealStatus;
  imageUrl?: string;
  votesCount: number;
  votedByMe: boolean;
  createdBy: { id: string; name: string };
}

export interface RecipeDTO {
  id: string;
  title: string;
  description: string;
  instructions: string;
  prepMinutes: number;
  cookMinutes: number;
  defaultServings: number;
  ingredients: IngredientItem[];
  dietaryTags: DietaryLabel[];
  allergyNotes: string;
}

export function MealsClient({
  tripId,
  currentUserId,
  role,
  timezone,
  currency,
  tripDates,
  members,
  meals,
  recipes,
}: {
  tripId: string;
  currentUserId: string;
  role: TripRole;
  timezone: string;
  currency: string;
  tripDates: string[];
  members: Array<{ userId: string; name: string }>;
  meals: MealDTO[];
  recipes: RecipeDTO[];
}) {
  const router = useRouter();
  const canEdit = canParticipate(role);

  const [mealDialogOpen, setMealDialogOpen] = React.useState(false);
  const [recipeDialogOpen, setRecipeDialogOpen] = React.useState(false);
  const [expandedComments, setExpandedComments] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Meal form state
  const [date, setDate] = React.useState(tripDates[0] || new Date().toISOString().slice(0, 10));
  const [mealType, setMealType] = React.useState<MealType>("dinner");
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [recipeInstructions, setRecipeInstructions] = React.useState("");
  const [servings, setServings] = React.useState(members.length || 4);
  const [estimatedCost, setEstimatedCost] = React.useState("0");
  const [assignedCookId, setAssignedCookId] = React.useState("");
  const [dietaryTags, setDietaryTags] = React.useState<DietaryLabel[]>([]);
  const [allergyNotes, setAllergyNotes] = React.useState("");
  const [status, setStatus] = React.useState<MealStatus>("planned");
  const [ingredients, setIngredients] = React.useState<IngredientItem[]>([
    { name: "", quantity: 1, unit: "pcs" },
  ]);
  const [imageUrl, setImageUrl] = React.useState("");
  const [imagePublicId, setImagePublicId] = React.useState("");

  // Recipe form state
  const [recTitle, setRecTitle] = React.useState("");
  const [recDesc, setRecDesc] = React.useState("");
  const [recInstructions, setRecInstructions] = React.useState("");
  const [recServings, setRecServings] = React.useState(4);
  const [recIngredients, setRecIngredients] = React.useState<IngredientItem[]>([
    { name: "", quantity: 1, unit: "pcs" },
  ]);
  const [recDietary] = React.useState<DietaryLabel[]>([]);
  const [recAllergies, setRecAllergies] = React.useState("");

  function applyRecipeTemplate(recipeId: string) {
    const rec = recipes.find((r) => r.id === recipeId);
    if (!rec) return;
    setName(rec.title);
    setDescription(rec.description);
    setRecipeInstructions(rec.instructions);
    setServings(rec.defaultServings);
    setIngredients(
      rec.ingredients.length > 0
        ? rec.ingredients.map((i) => ({ ...i }))
        : [{ name: "", quantity: 1, unit: "pcs" }]
    );
    setDietaryTags(rec.dietaryTags);
    setAllergyNotes(rec.allergyNotes);
  }

  async function handleCreateMeal(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const cleanIngredients = ingredients.filter((i) => i.name.trim().length > 0);
      const res = await createMealAction(tripId, {
        date,
        mealType,
        name,
        description,
        recipeInstructions,
        ingredients: cleanIngredients,
        baseServings: servings,
        servings,
        estimatedCost,
        assignedCookId,
        dietaryTags,
        allergyNotes,
        status,
        imageUrl,
        imagePublicId: imagePublicId || undefined,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Meal saved!");
      setMealDialogOpen(false);
      setName("");
      setDescription("");
      setRecipeInstructions("");
      setAllergyNotes("");
      setDietaryTags([]);
      setIngredients([{ name: "", quantity: 1, unit: "pcs" }]);
      setImageUrl("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateRecipe(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const cleanIngredients = recIngredients.filter((i) => i.name.trim().length > 0);
      const res = await createRecipeAction(tripId, {
        title: recTitle,
        description: recDesc,
        instructions: recInstructions,
        defaultServings: recServings,
        ingredients: cleanIngredients,
        dietaryTags: recDietary,
        allergyNotes: recAllergies,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Recipe saved to trip library!");
      setRecipeDialogOpen(false);
      setRecTitle("");
      setRecDesc("");
      setRecInstructions("");
      setRecAllergies("");
      setRecIngredients([{ name: "", quantity: 1, unit: "pcs" }]);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSyncToShopping(mealId: string) {
    const res = await syncMealToShoppingAction(tripId, mealId);
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    if ("addedCount" in res) {
      toast.success(
        `Shopping list updated (${res.addedCount} added, ${res.mergedCount} merged)`
      );
    }
    router.refresh();
  }

  async function handleAdjustServings(meal: MealDTO, delta: number) {
    const next = Math.max(1, meal.servings + delta);
    if (next === meal.servings) return;
    const res = await updateMealServingsAction(tripId, meal.id, next);
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(`Scaled ingredients for ${next} servings`);
    router.refresh();
  }

  const totalFoodEstimateMinor = meals.reduce(
    (acc, m) => acc + m.estimatedCostMinor,
    0
  );
  const scheduledMeals = meals.filter((m) => m.status !== "suggested");
  const suggestedMeals = meals.filter((m) => m.status === "suggested");

  const mealsByDay = new Map<string, MealDTO[]>();
  for (const d of tripDates) {
    mealsByDay.set(d, []);
  }
  for (const m of scheduledMeals) {
    const iso = toDateOnlyISO(m.date);
    const list = mealsByDay.get(iso) ?? [];
    list.push(m);
    mealsByDay.set(iso, list);
  }

  const renderMealCard = (meal: MealDTO) => {
    const canDelete = canEditOrDeleteOwnResource(
      role,
      currentUserId,
      meal.createdBy.id
    );
    const commentsOpen = expandedComments === meal.id;

    return (
      <Card key={meal.id}>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="default">{formatLabel(meal.mealType)}</Badge>
                <Badge variant="outline">{formatLabel(meal.status)}</Badge>
                {meal.dietaryTags.map((tag) => (
                  <Badge key={tag} variant="secondary">
                    {formatLabel(tag)}
                  </Badge>
                ))}
              </div>
              <CardTitle className="text-base pt-1">{meal.name}</CardTitle>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {meal.assignedCook ? (
                  <span className="inline-flex items-center gap-1">
                    <ChefHat className="h-3.5 w-3.5 text-primary" />
                    Cook: {meal.assignedCook.name}
                  </span>
                ) : null}
                <span>Est. {formatCurrency(meal.estimatedCostMinor, currency)}</span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {canEdit ? (
                <div className="flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs">
                  <button
                    type="button"
                    onClick={() => handleAdjustServings(meal, -1)}
                    className="p-0.5 hover:text-primary cursor-pointer"
                    title="Decrease servings"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="px-1 font-medium">{meal.servings} serv.</span>
                  <button
                    type="button"
                    onClick={() => handleAdjustServings(meal, 1)}
                    className="p-0.5 hover:text-primary cursor-pointer"
                    title="Increase servings"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <Badge variant="muted">{meal.servings} servings</Badge>
              )}

              {canDelete ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={async () => {
                    await deleteMealAction(tripId, meal.id);
                    toast.success("Meal removed");
                    router.refresh();
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              ) : null}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 text-sm">
          {meal.description ? (
            <p className="text-foreground/85">{meal.description}</p>
          ) : null}

          {meal.allergyNotes ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
              <div>
                <strong>Allergy &amp; Safety Note:</strong> {meal.allergyNotes}
              </div>
            </div>
          ) : null}

          {meal.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={meal.imageUrl}
              alt={meal.name}
              className="max-h-48 rounded-xl object-cover border border-border"
            />
          ) : null}

          {meal.ingredients.length > 0 ? (
            <div className="rounded-xl bg-muted/40 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
                Ingredients ({meal.servings} servings)
              </p>
              <ul className="grid gap-1 sm:grid-cols-2 text-xs">
                {meal.ingredients.map((ing, i) => (
                  <li key={i}>
                    • {ing.quantity} {ing.unit} {ing.name}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              size="sm"
              variant={meal.votedByMe ? "default" : "outline"}
              disabled={!canEdit}
              onClick={async () => {
                await reactAction(tripId, "meal", meal.id, "vote");
                router.refresh();
              }}
            >
              <ThumbsUp className="h-3.5 w-3.5" />
              {meal.votesCount}
            </Button>

            {canEdit && meal.status === "suggested" ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={async () => {
                  await approveMealAction(tripId, meal.id);
                  toast.success("Dish scheduled into meal plan!");
                  router.refresh();
                }}
              >
                <Check className="h-3.5 w-3.5" />
                Approve to Plan
              </Button>
            ) : null}

            {canEdit && meal.ingredients.length > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleSyncToShopping(meal.id)}
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                Add Ingredients to Shopping
              </Button>
            ) : null}

            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setExpandedComments(commentsOpen ? null : meal.id)}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Comments
            </Button>
          </div>

          {commentsOpen ? (
            <CommentThread
              tripId={tripId}
              targetType="meal"
              targetId={meal.id}
              currentUserId={currentUserId}
              role={role}
              timezone={timezone}
            />
          ) : null}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Meal Planner &amp; Food</h2>
          <p className="text-sm text-muted-foreground">
            Day-by-day cabin meals · Estimated total food cost:{" "}
            <strong className="text-foreground">
              {formatCurrency(totalFoodEstimateMinor, currency)}
            </strong>
          </p>
        </div>
        {canEdit ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setRecipeDialogOpen(true)}>
              <BookOpen className="h-4 w-4" />
              New Recipe
            </Button>
            <Button onClick={() => setMealDialogOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Meal / Suggestion
            </Button>
          </div>
        ) : null}
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-950 flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
        <span>
          Dietary tags are planning aids only and do not guarantee allergen-free
          preparation. Always verify allergy notes and product labels before cooking.
        </span>
      </div>

      <Tabs defaultValue="schedule">
        <TabsList>
          <TabsTrigger value="schedule">
            Day-by-Day Plan ({scheduledMeals.length})
          </TabsTrigger>
          <TabsTrigger value="suggestions">
            Dish Suggestions ({suggestedMeals.length})
          </TabsTrigger>
          <TabsTrigger value="recipes">
            Trip Recipes ({recipes.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="schedule" className="space-y-6">
          {Array.from(mealsByDay.entries()).map(([dayIso, dayMeals], idx) => (
            <section key={dayIso} className="space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 className="font-semibold text-base">
                  Day {idx + 1} · {formatDateOnly(`${dayIso}T00:00:00.000Z`)}
                </h3>
                {canEdit ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setDate(dayIso);
                      setStatus("planned");
                      setMealDialogOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add meal
                  </Button>
                ) : null}
              </div>
              {dayMeals.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2">
                  No meals scheduled for this day yet.
                </p>
              ) : (
                <div className="grid gap-3">{dayMeals.map(renderMealCard)}</div>
              )}
            </section>
          ))}
        </TabsContent>

        <TabsContent value="suggestions" className="space-y-4">
          {suggestedMeals.length === 0 ? (
            <EmptyState
              icon={UtensilsCrossed}
              title="No pending dish suggestions"
              description="Suggest a dish for the group to vote on before adding it to a trip day."
            />
          ) : (
            <div className="grid gap-4">{suggestedMeals.map(renderMealCard)}</div>
          )}
        </TabsContent>

        <TabsContent value="recipes" className="space-y-4">
          {recipes.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No saved recipes yet"
              description="Save favorite cabin recipes like taco fredag, fårikål, or waffle batter to reuse on any day."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {recipes.map((r) => (
                <Card key={r.id}>
                  <CardHeader>
                    <CardTitle className="text-base">{r.title}</CardTitle>
                    <p className="text-xs text-muted-foreground">
                      Prep {r.prepMinutes}m · Cook {r.cookMinutes}m · {r.defaultServings}{" "}
                      servings
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {r.description ? <p>{r.description}</p> : null}
                    {r.allergyNotes ? (
                      <p className="text-xs text-amber-800 bg-amber-50 p-2 rounded-lg">
                        Allergies: {r.allergyNotes}
                      </p>
                    ) : null}
                    {r.ingredients.length > 0 ? (
                      <ul className="text-xs text-muted-foreground space-y-0.5">
                        {r.ingredients.map((i, idx) => (
                          <li key={idx}>
                            • {i.quantity} {i.unit} {i.name}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {canEdit ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          applyRecipeTemplate(r.id);
                          setMealDialogOpen(true);
                        }}
                      >
                        Use in Meal Plan
                      </Button>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Add Meal Dialog */}
      <Dialog open={mealDialogOpen} onOpenChange={setMealDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Plan or Suggest a Meal</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateMeal} className="space-y-4">
            {recipes.length > 0 ? (
              <div className="space-y-1.5">
                <Label>Load from saved recipe (optional)</Label>
                <Select onChange={(e) => applyRecipeTemplate(e.target.value)} defaultValue="">
                  <option value="">Choose a recipe...</option>
                  {recipes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="meal-date">Date</Label>
                <Input
                  id="meal-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meal-type">Meal type</Label>
                <Select
                  id="meal-type"
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as MealType)}
                >
                  {MEAL_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {formatLabel(t)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meal-status">Status</Label>
                <Select
                  id="meal-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as MealStatus)}
                >
                  {MEAL_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {formatLabel(s)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="meal-name">Dish name</Label>
              <Input
                id="meal-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Reinsdyrgryte with mashed potatoes"
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="meal-servings">Servings</Label>
                <Input
                  id="meal-servings"
                  type="number"
                  min={1}
                  max={100}
                  value={servings}
                  onChange={(e) => setServings(Number(e.target.value) || 1)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meal-cost">Est. cost ({currency})</Label>
                <Input
                  id="meal-cost"
                  value={estimatedCost}
                  onChange={(e) => setEstimatedCost(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meal-cook">Assigned cook</Label>
                <Select
                  id="meal-cook"
                  value={assignedCookId}
                  onChange={(e) => setAssignedCookId(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Dietary labels</Label>
              <div className="flex flex-wrap gap-2">
                {DIETARY_LABELS.map((tag) => {
                  const active = dietaryTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setDietaryTags((prev) =>
                          active ? prev.filter((t) => t !== tag) : [...prev, tag]
                        )
                      }
                      className={`px-2.5 py-1 rounded-full text-xs border cursor-pointer ${
                        active
                          ? "bg-primary text-primary-foreground border-primary"
                          : "border-border text-muted-foreground"
                      }`}
                    >
                      {formatLabel(tag)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="meal-allergy">Allergy notes</Label>
              <Input
                id="meal-allergy"
                value={allergyNotes}
                onChange={(e) => setAllergyNotes(e.target.value)}
                placeholder="Contains dairy & pine nuts; keep gluten-free pasta separate"
              />
            </div>

            <div className="space-y-2">
              <Label>Ingredients</Label>
              {ingredients.map((ing, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_80px_80px] gap-2">
                  <Input
                    placeholder="Ingredient"
                    value={ing.name}
                    onChange={(e) => {
                      const next = [...ingredients];
                      next[idx] = { ...next[idx], name: e.target.value };
                      setIngredients(next);
                    }}
                  />
                  <Input
                    type="number"
                    step="0.1"
                    min="0"
                    value={ing.quantity}
                    onChange={(e) => {
                      const next = [...ingredients];
                      next[idx] = { ...next[idx], quantity: Number(e.target.value) || 0 };
                      setIngredients(next);
                    }}
                  />
                  <Input
                    placeholder="unit"
                    value={ing.unit}
                    onChange={(e) => {
                      const next = [...ingredients];
                      next[idx] = { ...next[idx], unit: e.target.value };
                      setIngredients(next);
                    }}
                  />
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setIngredients((prev) => [...prev, { name: "", quantity: 1, unit: "pcs" }])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add ingredient
              </Button>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="meal-desc">Notes / Recipe Instructions</Label>
              <Textarea
                id="meal-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Photo (optional)</Label>
              <CloudinaryUploader
                tripId={tripId}
                category="meal"
                accept="image/*"
                label="Upload meal photo"
                currentUrl={imageUrl}
                onUploaded={(f) => {
                  setImageUrl(f.url);
                  setImagePublicId(f.cloudinaryPublicId);
                }}
                onClear={() => setImageUrl("")}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setMealDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save Meal
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Recipe Dialog */}
      <Dialog open={recipeDialogOpen} onOpenChange={setRecipeDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Save Trip Recipe</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateRecipe} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="rec-title">Recipe title</Label>
              <Input
                id="rec-title"
                value={recTitle}
                onChange={(e) => setRecTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rec-servings">Default servings</Label>
              <Input
                id="rec-servings"
                type="number"
                min={1}
                value={recServings}
                onChange={(e) => setRecServings(Number(e.target.value) || 4)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rec-desc">Description</Label>
              <Textarea
                id="rec-desc"
                value={recDesc}
                onChange={(e) => setRecDesc(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rec-inst">Instructions</Label>
              <Textarea
                id="rec-inst"
                value={recInstructions}
                onChange={(e) => setRecInstructions(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rec-allergy">Allergy notes</Label>
              <Input
                id="rec-allergy"
                value={recAllergies}
                onChange={(e) => setRecAllergies(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Ingredients</Label>
              {recIngredients.map((ing, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_80px_80px] gap-2">
                  <Input
                    placeholder="Ingredient"
                    value={ing.name}
                    onChange={(e) => {
                      const next = [...recIngredients];
                      next[idx] = { ...next[idx], name: e.target.value };
                      setRecIngredients(next);
                    }}
                  />
                  <Input
                    type="number"
                    step="0.1"
                    min="0"
                    value={ing.quantity}
                    onChange={(e) => {
                      const next = [...recIngredients];
                      next[idx] = { ...next[idx], quantity: Number(e.target.value) || 0 };
                      setRecIngredients(next);
                    }}
                  />
                  <Input
                    placeholder="unit"
                    value={ing.unit}
                    onChange={(e) => {
                      const next = [...recIngredients];
                      next[idx] = { ...next[idx], unit: e.target.value };
                      setRecIngredients(next);
                    }}
                  />
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setRecIngredients((prev) => [
                    ...prev,
                    { name: "", quantity: 1, unit: "pcs" },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add ingredient
              </Button>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRecipeDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save Recipe
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
