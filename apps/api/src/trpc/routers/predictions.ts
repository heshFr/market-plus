import { z } from "zod";
import { router, protectedProcedure } from "../init.js";
import { process as runPredictionEngine } from "@marketpulse/prediction-engine";

export const predictionsRouter = router({
  triggerProcessForEvent: protectedProcedure
    .input(z.object({ eventId: z.string().uuid() }))
    .mutation(async ({ input }) => {
      const result = await runPredictionEngine(input.eventId);
      return result;
    }),
});
