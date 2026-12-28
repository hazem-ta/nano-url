const ClickEvent = require('../models/ClickEvent');
const {
  buildDateBuckets,
  formatBreakdown,
  mergeTimeseries
} = require('../utils/analytics');

async function aggregateClickAnalytics(matchStage, days) {
  const facetResult = await ClickEvent.aggregate([
    { $match: matchStage },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              periodClicks: { $sum: 1 },
              visitors: { $addToSet: '$visitorHash' }
            }
          },
          {
            $project: {
              _id: 0,
              periodClicks: 1,
              uniqueVisitors: { $size: '$visitors' }
            }
          }
        ],
        timeseries: [
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp', timezone: 'UTC' } },
              clicks: { $sum: 1 },
              visitors: { $addToSet: '$visitorHash' }
            }
          },
          {
            $project: {
              _id: 1,
              clicks: 1,
              uniqueVisitors: { $size: '$visitors' }
            }
          },
          { $sort: { _id: 1 } }
        ],
        devices: [
          { $group: { _id: '$device', count: { $sum: 1 } } },
          { $sort: { count: -1 } }
        ],
        browsers: [
          { $group: { _id: '$browser', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 6 }
        ],
        os: [
          { $group: { _id: '$os', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 6 }
        ],
        referrers: [
          { $group: { _id: '$referrer', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 8 }
        ],
        countries: [
          { $group: { _id: '$country', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 8 }
        ]
      }
    }
  ]);

  const facet = facetResult[0] || {};
  const totals = facet.totals?.[0] || { periodClicks: 0, uniqueVisitors: 0 };
  const buckets = buildDateBuckets(days);

  return {
    periodClicks: totals.periodClicks,
    uniqueVisitors: totals.uniqueVisitors,
    clicksOverTime: mergeTimeseries(buckets, facet.timeseries),
    devices: formatBreakdown(facet.devices, totals.periodClicks),
    browsers: formatBreakdown(facet.browsers, totals.periodClicks),
    os: formatBreakdown(facet.os, totals.periodClicks),
    referrers: formatBreakdown(facet.referrers, totals.periodClicks),
    countries: formatBreakdown(facet.countries, totals.periodClicks)
  };
}

module.exports = { aggregateClickAnalytics };
