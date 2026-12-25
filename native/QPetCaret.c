// macOS helper. One newline in, one pair of screen points or "-" out.
// Read only the focused element's collapsed selection bounds. Never ask for
// text, keystrokes, window titles or access to the Accessibility subsystem.
#include <ApplicationServices/ApplicationServices.h>
#include <math.h>
#include <stdio.h>

static int insertionPoint(AXUIElementRef system, CGPoint *result) {
  CFTypeRef focus = NULL, role = NULL, value = NULL, bounds = NULL;
  CFRange range;
  CGRect rect;
  int ok = 0;
  if (!AXIsProcessTrusted()) return 0;
  if (AXUIElementCopyAttributeValue(system, kAXFocusedUIElementAttribute, &focus) != kAXErrorSuccess ||
      !focus || CFGetTypeID(focus) != AXUIElementGetTypeID()) goto cleanup;
  AXUIElementRef element = (AXUIElementRef)focus;
  AXUIElementSetMessagingTimeout(element, 0.12f);
  AXUIElementCopyAttributeValue(element, kAXSubroleAttribute, &role);
  if (role && CFEqual(role, kAXSecureTextFieldSubrole)) goto cleanup;
  if (AXUIElementCopyAttributeValue(element, kAXSelectedTextRangeAttribute, &value) != kAXErrorSuccess ||
      !value || CFGetTypeID(value) != AXValueGetTypeID() ||
      !AXValueGetValue((AXValueRef)value, kAXValueCFRangeType, &range) ||
      range.length != 0 || range.location < 0) goto cleanup;
  if (AXUIElementCopyParameterizedAttributeValue(element, kAXBoundsForRangeParameterizedAttribute,
                                                value, &bounds) != kAXErrorSuccess ||
      !bounds || CFGetTypeID(bounds) != AXValueGetTypeID() ||
      !AXValueGetValue((AXValueRef)bounds, kAXValueCGRectType, &rect)) goto cleanup;
  if (!isfinite(rect.origin.x) || !isfinite(rect.origin.y) || rect.size.width < 0 ||
      rect.size.width > 10 || !(rect.size.height > 0 && rect.size.height < 500)) goto cleanup;
  result->x = rect.origin.x;
  result->y = rect.origin.y + rect.size.height / 2;
  ok = 1;
cleanup:
  if (bounds) CFRelease(bounds);
  if (value) CFRelease(value);
  if (role) CFRelease(role);
  if (focus) CFRelease(focus);
  return ok;
}

#include <string.h>
extern int qpet_locate(void);
#include <CoreAudio/CoreAudio.h>
#include <stdlib.h>
#include <unistd.h>

#if __MAC_OS_X_VERSION_MAX_ALLOWED >= 140200
static int otherOutput(const char *line) __attribute__((availability(macos,introduced=14.2)));
static int otherOutput(const char *line) {
  pid_t ours[256];
  size_t count=0;
  while (*line && count < 256) {
    char *end;
    long id=strtol(line,&end,10);
    if (id<=0 || end==line || (*end!=',' && *end!='\n')) return 0;
    ours[count++]=(pid_t)id;
    if (*end=='\n') {line=end;break;}
    line=end+1;
  }
  if(!count || *line!='\n')return 0;

  AudioObjectPropertyAddress key={kAudioHardwarePropertyProcessObjectList,
    kAudioObjectPropertyScopeGlobal,kAudioObjectPropertyElementMain};
  AudioObjectID processes[1024];
  UInt32 size=sizeof processes;
  if (AudioObjectGetPropertyData(kAudioObjectSystemObject,&key,0,NULL,&size,processes)!=noErr ||
      size>sizeof processes) return 0;
  for (UInt32 i=0; i<size/sizeof(AudioObjectID); ++i) {
    UInt32 out=0,len=sizeof out;
    key.mSelector=kAudioProcessPropertyIsRunningOutput;
    if (AudioObjectGetPropertyData(processes[i],&key,0,NULL,&len,&out)!=noErr || !out) continue;
    pid_t pid=0;
    len=sizeof pid;
    key.mSelector=kAudioProcessPropertyPID;
    if (AudioObjectGetPropertyData(processes[i],&key,0,NULL,&len,&pid)!=noErr || pid<=0) continue;
    size_t j=0;
    while(j<count && pid!=ours[j])j++;
    if(j==count)return 1;
  }
  return 0;
}
#endif

static int playback(void) {
  char line[4096];
  while (fgets(line,sizeof line,stdin)) {
    int active=0;
#if __MAC_OS_X_VERSION_MAX_ALLOWED >= 140200
    if (__builtin_available(macOS 14.2,*))active=otherOutput(line);
#endif
    printf("%d\n",active);
    fflush(stdout);
  }
  return 0;
}

extern int dictate(const char *locale);
int main(int argc, char *argv[]) {
  if (argc == 3 && strcmp(argv[1], "--dictate") == 0) return dictate(argv[2]);
  if (argc == 2 && strcmp(argv[1], "--locate") == 0) return qpet_locate();
  if (argc == 2 && strcmp(argv[1], "--playback") == 0) return playback();
  AXUIElementRef system = AXUIElementCreateSystemWide();
  if (!system) return 1;
  AXUIElementSetMessagingTimeout(system, 0.12f);
  // Read the session aggregate, without an event tap or a new permission.
  uint32_t last = CGEventSourceCounterForEventType(kCGEventSourceStateCombinedSessionState, kCGEventScrollWheel);
  char line[16];
  while (fgets(line, sizeof line, stdin)) {
    CGPoint point;
    if (insertionPoint(system, &point))
      printf("%.0f %.0f", point.x, point.y);
    else
      putchar('-');
    if (line[0]=='w') {
      uint32_t current = CGEventSourceCounterForEventType(kCGEventSourceStateCombinedSessionState, kCGEventScrollWheel);
      uint32_t count = current>=last ? current-last : 0;
      last = current;
      printf(" %u 0", (count>96 ? 96 : count)*35u);
    }
    putchar('\n');
    fflush(stdout);
  }
  CFRelease(system);
  return 0;
}
