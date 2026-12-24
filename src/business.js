/** Attack: none, only the names of the kinds of business. */

const names = (text) => text.trim().split(/\s+/);

/**
 * The kinds of business that schema.org puts under LocalBusiness, read on 2026-12-24 at
 * https://schema.org/LocalBusiness: they have a door, or a region they go to.
 */
export const PLACES = names(`
  LocalBusiness AnimalShelter ArchiveOrganization AutomotiveBusiness AutoBodyShop AutoDealer AutoPartsStore
  AutoRental AutoRepair AutoWash GasStation MotorcycleDealer MotorcycleRepair ChildCare Dentist
  DryCleaningOrLaundry EmergencyService EmploymentAgency EntertainmentBusiness AmusementPark ArtGallery Casino
  ComedyClub MovieTheater NightClub FinancialService AccountingService BankOrCreditUnion InsuranceAgency
  FoodEstablishment Bakery BarOrPub Brewery CafeOrCoffeeShop Distillery FastFoodRestaurant IceCreamShop
  Restaurant Winery GovernmentOffice HealthAndBeautyBusiness BeautySalon DaySpa HairSalon HealthClub NailSalon
  TattooParlor HomeAndConstructionBusiness Electrician GeneralContractor HVACBusiness HousePainter Locksmith
  MovingCompany Plumber RoofingContractor InternetCafe LegalService Attorney Notary Library LodgingBusiness
  BedAndBreakfast Campground Hostel Hotel Motel Resort VacationRental MedicalBusiness MedicalClinic Optician
  Pharmacy Physician ProfessionalService RadioStation RealEstateAgent RecyclingCenter SelfStorage
  ShoppingCenter SportsActivityLocation BowlingAlley ExerciseGym GolfCourse PublicSwimmingPool SkiResort
  SportsClub StadiumOrArena TennisComplex Store BikeStore BookStore ClothingStore ComputerStore
  ConvenienceStore DepartmentStore ElectronicsStore Florist FurnitureStore GardenStore GroceryStore
  HardwareStore HobbyShop HomeGoodsStore JewelryStore LiquorStore MobilePhoneStore MusicStore
  OfficeEquipmentStore OutletStore PawnShop PetStore ShoeStore SportingGoodsStore TireShop ToyStore
  WholesaleStore TelevisionStation TouristInformationCenter TravelAgency
`);

/** Who can be anywhere: a brand, a shop without a door, a person, an association. */
const ANYWHERE = names(`
  Organization Corporation EducationalOrganization CollegeOrUniversity School NGO OnlineBusiness OnlineStore
  PerformingGroup MusicGroup Person ResearchOrganization SportsTeam VeterinaryCare
`);

export const KINDS = [...PLACES, ...ANYWHERE];

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** What a site must decide, and which of them can be proved with words that a page shows. */
export const DISCIPLINES = {
  psychology: { inWords: true },
  search: { inWords: true },
  answers: { inWords: true },
  brand: { inWords: true },
  colour: { inWords: false },
  layout: { inWords: false },
};

/** The town or region a business is looked for in, when it has one. */
export const placeOf = (business) => business?.address?.locality ?? business?.serves?.[0];
