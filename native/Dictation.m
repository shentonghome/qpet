#import <AVFoundation/AVFoundation.h>
#import <Speech/Speech.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

// One process per press. A permission sheet always ends that press.
int dictate(const char *locale) {
    @autoreleasepool {
        AVAuthorizationStatus mic = [AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeAudio];
        if (mic == AVAuthorizationStatusNotDetermined) {
            [AVCaptureDevice requestAccessForMediaType:AVMediaTypeAudio completionHandler:^(BOOL allowed){
                exit(allowed ? 3 : 2);
            }];
            dispatch_main();
        }
        if (mic != AVAuthorizationStatusAuthorized) return 2;
        SFSpeechRecognizerAuthorizationStatus status = [SFSpeechRecognizer authorizationStatus];
        if (status == SFSpeechRecognizerAuthorizationStatusNotDetermined) {
            [SFSpeechRecognizer requestAuthorization:^(SFSpeechRecognizerAuthorizationStatus reply){
                exit(reply == SFSpeechRecognizerAuthorizationStatusAuthorized ? 3 : 2);
            }];
            dispatch_main();
        }
        if (status != SFSpeechRecognizerAuthorizationStatusAuthorized) return 2;
        NSLocale *lang = [[NSLocale alloc] initWithLocaleIdentifier:[NSString stringWithUTF8String:locale]];
        SFSpeechRecognizer *engine = [[SFSpeechRecognizer alloc] initWithLocale:lang];
        if (!engine || !engine.supportsOnDeviceRecognition || !engine.available) return 2;
        SFSpeechAudioBufferRecognitionRequest *request = [SFSpeechAudioBufferRecognitionRequest new];
        request.requiresOnDeviceRecognition = YES;
        request.shouldReportPartialResults = NO;
        AVAudioEngine *audio = [AVAudioEngine new];
        AVAudioInputNode *input = [audio inputNode];
        AVAudioFormat *format = [input outputFormatForBus:0];
        if (!format || !format.channelCount || !format.sampleRate) return 2;
        [input installTapOnBus:0 bufferSize:1024 format:format
            block:^(AVAudioPCMBuffer *buffer, AVAudioTime *time){ [request appendAudioPCMBuffer:buffer]; }];
        SFSpeechRecognitionTask *task = [engine recognitionTaskWithRequest:request
            resultHandler:^(SFSpeechRecognitionResult *result, NSError *error){
                if (result && result.isFinal) {
                    fputs(result.bestTranscription.formattedString.UTF8String,stdout);
                    exit(0);
                }
                if (error) exit(2);
            }];
        if (!task || ![audio startAndReturnError:NULL]) return 2;
        dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0),^{
            char command[16];
            if (!fgets(command,sizeof(command),stdin) || strcmp(command,"stop\n")) exit(2);
            dispatch_async(dispatch_get_main_queue(),^{
                [audio stop];
                [input removeTapOnBus:0];
                [request endAudio];
            });
        });
        dispatch_main();
    }
}
