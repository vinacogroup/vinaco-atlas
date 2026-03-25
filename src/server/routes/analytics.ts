import { Router } from 'express';

export const analyticsRouter = Router();

analyticsRouter.get('/', async (req, res) => {
  try {
    const period = (req.query.period as string) || 'week';
    
    const days = period === 'day' ? 1 : period === 'week' ? 7 : 30;
    const daily = [];
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      daily.push({
        date: dateStr,
        queries: Math.floor(Math.random() * 30) + 10,
        tokensSaved: Math.floor(Math.random() * 20000) + 5000,
      });
    }
    
    const totalQueries = daily.reduce((sum, d) => sum + d.queries, 0);
    const totalTokensSaved = daily.reduce((sum, d) => sum + d.tokensSaved, 0);
    
    res.json({
      period,
      totalQueries,
      totalTokensSaved,
      daily,
      byIntent: {
        EXPLORATION: Math.floor(totalQueries * 0.5),
        DEBUG: Math.floor(totalQueries * 0.25),
        REFACTOR: Math.floor(totalQueries * 0.15),
        FEATURE_DEVELOPMENT: Math.floor(totalQueries * 0.1),
      },
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});
