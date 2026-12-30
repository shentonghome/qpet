package com.qpet.mobile;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;
import android.app.Application;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import android.view.Surface;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowSensor;

@RunWith(RobolectricTestRunner.class)
@Config(sdk={26,35})
public class TiltSensorTest {
    @Test public void fourOrientationsRestNoiseAndUprightPitch() {
        TiltSensor.Filter f = new TiltSensor.Filter();
        int[] rotation = {Surface.ROTATION_0,Surface.ROTATION_90,Surface.ROTATION_180,Surface.ROTATION_270};
        float[][] slope = {{-3,3},{3,3},{3,-3},{-3,-3}};
        for (int i=0; i<4; i++) {
            assertTrue(f.update(0,0,9.81f,rotation[i],false));
            assertEquals(0,f.right,0.001);
            assertEquals(0,f.down,0.001);
            f.update(0.01f,-0.04f,9.77f,rotation[i],false);
            assertEquals(0,f.right,0.001);
            assertEquals(0,f.down,0.001);
            for(int j=0;j<17;j++) f.update(slope[i][0],slope[i][1],8.8f,rotation[i],i%2==0);
            assertTrue(f.right>0.6f && f.right<=1 && f.down>0.6f && f.down<=1);
        }
        assertFalse(f.update(0,0,0,0,true));
        assertFalse(f.update(Float.NaN,0,9.8f,0,true));
        assertFalse(f.update(0,24,2,0,true));
        f.update(0,9.8f,0,0,false);
        for(int j=0;j<8;j++) f.update(0,9,3.5f,0,false);
        assertTrue(f.down<-0.7f);
    }

    @Test public void suppressesIdleFramesAndRecalibratesAfterRotation() {
        TiltSensor.Filter f = new TiltSensor.Filter();
        assertTrue(f.update(0,7,7,Surface.ROTATION_0,false));
        assertTrue(f.reset);
        for(int i=0;i<150;i++)
            assertFalse(f.update(0.02f,7.02f,7.01f,Surface.ROTATION_0,false));
        assertTrue(f.update(-2,7,7,Surface.ROTATION_0,false));
        assertFalse(f.reset);
        assertTrue(f.right>0);
        for(int i=0;i<30;i++) f.update(0,7,7,Surface.ROTATION_0,false);
        assertEquals(0,f.right,0);
        assertFalse(f.update(0,7,7,Surface.ROTATION_0,false));
        assertTrue(f.update(6,1,7,Surface.ROTATION_90,false));
        assertTrue(f.reset);
        assertEquals(0,f.right,0);
        assertEquals(0,f.down,0);
    }

    @Test public void fallbackOnlyListensWhenRequested() {
        Application app=RuntimeEnvironment.getApplication();
        SensorManager manager=app.getSystemService(SensorManager.class);
        Sensor accel=ShadowSensor.newInstance(Sensor.TYPE_ACCELEROMETER);
        shadowOf(manager).addSensor(accel);
        TiltSensor.Output output = new TiltSensor.Output(){
            public int rotation(){return 0;}
            public void onTilt(float x,float y,boolean reset){}
        };
        TiltSensor tilt=new TiltSensor(app,output);
        assertTrue(tilt.available());
        assertFalse(tilt.active());
        tilt.enable(true);
        tilt.enable(true);
        assertTrue(shadowOf(manager).hasListener(tilt,accel));
        tilt.enable(false);
        assertFalse(shadowOf(manager).hasListener(tilt));
        Sensor gravity=ShadowSensor.newInstance(Sensor.TYPE_GRAVITY);
        shadowOf(manager).addSensor(gravity);
        TiltSensor preferred=new TiltSensor(app,output);
        preferred.enable(true);
        assertTrue(shadowOf(manager).hasListener(preferred,gravity));
        preferred.enable(false);
        assertFalse(shadowOf(manager).hasListener(preferred));
    }
}
