# Backend Test & Coverage Report

Generated from `cd backend && npm run test:cov`

## Summary
- **Test Suites:** 18 passed, 18 total
- **Tests:** 96 passed, 96 total
- **Coverage Thresholds:**
  - Global statements/lines >= 85%: **93.98% statements / 93.92% lines** (PASS)
  - `src/services/**` statements/lines >= 90%: **100% statements / 100% lines** (PASS)

## Coverage Breakdown

| File | % Stmts | % Branch | % Funcs | % Lines |
| --- | ---: | ---: | ---: | ---: |
| **All files** | **93.98** | **83.09** | **95.23** | **93.92** |
| `src/app.ts` | 100 | 100 | 100 | 100 |
| `src/config/env.ts` | 76.92 | 66.66 | 50 | 76.92 |
| `src/controllers/authController.ts` | 100 | 100 | 100 | 100 |
| `src/controllers/bookingController.ts` | 95.65 | 100 | 100 | 95.65 |
| `src/controllers/eventController.ts` | 94.87 | 50 | 100 | 94.87 |
| `src/middleware/authenticate.ts` | 87.5 | 83.33 | 100 | 87.5 |
| `src/middleware/errorHandler.ts` | 100 | 100 | 100 | 100 |
| `src/middleware/requireAdmin.ts` | 77.77 | 75 | 100 | 77.77 |
| `src/middleware/validate.ts` | 100 | 100 | 100 | 100 |
| `src/repositories/bookingRepository.ts` | 100 | 100 | 100 | 100 |
| `src/repositories/eventRepository.ts` | 73.91 | 63.63 | 90.9 | 73.91 |
| `src/repositories/userRepository.ts` | 70 | 0 | 100 | 70 |
| `src/routes/authRoutes.ts` | 100 | 100 | 100 | 100 |
| `src/routes/bookingRoutes.ts` | 100 | 100 | 100 | 100 |
| `src/routes/eventRoutes.ts` | 100 | 100 | 100 | 100 |
| `src/services/authService.ts` | 100 | 100 | 100 | 100 |
| `src/services/bookingService.ts` | 100 | 100 | 100 | 100 |
| `src/services/eventService.ts` | 100 | 100 | 100 | 100 |
| `src/utils/clock.ts` | 50 | 100 | 0 | 50 |
| `src/utils/errors.ts` | 100 | 12.5 | 100 | 100 |
| `src/utils/jwt.ts` | 85.71 | 77.77 | 100 | 85.71 |
| `src/utils/password.ts` | 100 | 100 | 100 | 100 |
| `src/utils/prisma.ts` | 60 | 0 | 0 | 60 |
| `src/validators/authSchemas.ts` | 100 | 100 | 100 | 100 |
| `src/validators/bookingSchemas.ts` | 100 | 100 | 100 | 100 |
| `src/validators/eventSchemas.ts` | 98.18 | 92.85 | 100 | 98.07 |
