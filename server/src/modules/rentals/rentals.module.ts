import { Module } from '@nestjs/common';
import { RentalAvailability } from './availability.service.js';
import { BookingsService } from './bookings.service.js';
import { OrgBookingsService } from './org-bookings.service.js';
import { RatesService } from './rates.service.js';
import { MyBookingsController, OrgRentalsController, PublicRentalsController } from './rentals.controller.js';
import { RentalsService } from './rentals.service.js';

/**
 * Task 2.7 — rental rates and extras, public search/quote, bookings with UnitDayLock,
 * handover and return. Settles payments through PaymentHooks ('booking'); see server/README.md.
 */
@Module({
  controllers: [PublicRentalsController, MyBookingsController, OrgRentalsController],
  providers: [RentalAvailability, RentalsService, RatesService, BookingsService, OrgBookingsService],
  exports: [RentalAvailability, RentalsService],
})
export class RentalsModule {}
