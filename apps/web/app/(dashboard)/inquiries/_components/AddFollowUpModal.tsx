"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCreateFollowUp } from "@/lib/queries/inquiries";

const FOLLOW_UP_TYPES = ["CALL", "EMAIL", "MEETING", "STATUS_UPDATE"] as const;
const FOLLOW_UP_LABELS: Record<string, string> = {
  CALL: "📞 Call", EMAIL: "✉️ Email", MEETING: "👥 Meeting", STATUS_UPDATE: "📋 Status Update",
};

interface AddFollowUpModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inquiryId: string;
}

export function AddFollowUpModal({ open, onOpenChange, inquiryId }: AddFollowUpModalProps) {
  const [type, setType] = useState<string>("CALL");
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);

  const createMutation = useCreateFollowUp(inquiryId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await createMutation.mutateAsync({
      date: date ? `${date}T00:00:00.000Z` : undefined,
      type,
      notes: notes.trim() || undefined,
    });
    setNotes("");
    setType("CALL");
    setDate(new Date().toISOString().split("T")[0]);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-h2">Add Follow-up</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="fu-type" className="text-small font-medium">Type</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger id="fu-type" className="text-small">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FOLLOW_UP_TYPES.map((t) => (
                    <SelectItem key={t} value={t} className="text-small">
                      {FOLLOW_UP_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fu-date" className="text-small font-medium">Date</Label>
              <Input
                id="fu-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="text-small"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fu-notes" className="text-small font-medium">Notes</Label>
            <Textarea
              id="fu-notes"
              autoFocus
              rows={4}
              placeholder="What happened? Any action items?"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="resize-none text-small"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={createMutation.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
              Add Follow-up
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
