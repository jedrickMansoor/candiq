import { z } from "zod";

const analyticsQuerySchema = z
  .object({
    dateRange: z
      .enum([
        'last 4 years',
        'last 4 Years',
        'last 6 Months',
        'this Month',
        'this Months',
        'this week',
        'this Week',
      ])
      .transform((value) => {
        if (value === 'last 4 Years') return 'last 4 years';
        if (value === 'this Months') return 'this Month';
        if (value === 'this Week') return 'this week';
        return value;
      })
      .optional(),
  })
  .strict();

export { analyticsQuerySchema };
