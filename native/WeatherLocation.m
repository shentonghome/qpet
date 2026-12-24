// One-shot weather lookup in a dedicated invocation of the bundled helper.
// Discard the exact fix here. No continuous tracking or coordinate logging.
#import <CoreLocation/CoreLocation.h>
#import <Foundation/Foundation.h>
#include <stdio.h>

@interface WeatherFix : NSObject <CLLocationManagerDelegate>
@property(nonatomic) BOOL done;
@property(nonatomic) BOOL submitted;
@end

@implementation WeatherFix
- (void)locationManagerDidChangeAuthorization:(CLLocationManager *)manager {
  switch (manager.authorizationStatus) {
    // Core Location on macOS reports the desktop authorization state here.
    case kCLAuthorizationStatusAuthorizedAlways:
      if (!self.submitted) {
        self.submitted = YES;
        [manager requestLocation];
      }
      break;
    case kCLAuthorizationStatusNotDetermined:
      [manager requestWhenInUseAuthorization];
      break;
    default:
      self.done = YES;
  }
}
- (void)locationManager:(CLLocationManager *)manager didFailWithError:(NSError *)error {
  self.done = YES;
}
- (void)locationManager:(CLLocationManager *)manager didUpdateLocations:(NSArray<CLLocation *> *)locations {
  CLLocation *location = locations.lastObject;
  if (!self.done && location && location.horizontalAccuracy >= 0 &&
      [location.timestamp timeIntervalSinceNow] > -3600 &&
      CLLocationCoordinate2DIsValid(location.coordinate)) {
    printf("%.1f %.1f\n", location.coordinate.latitude, location.coordinate.longitude);
  }
  self.done = YES;
}
@end

int qpet_locate(void) {
  @autoreleasepool {
    WeatherFix *fix = [[WeatherFix alloc] init];
    CLLocationManager *manager = [[CLLocationManager alloc] init];
    manager.desiredAccuracy = kCLLocationAccuracyThreeKilometers;
    manager.delegate = fix;
    NSDate *until = [NSDate dateWithTimeIntervalSinceNow:18];
    while (!fix.done && until.timeIntervalSinceNow > 0)
      [[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.15]];
    manager.delegate = nil;
    [manager stopUpdatingLocation];
  }
  return 0;
}
