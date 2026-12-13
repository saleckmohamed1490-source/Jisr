اختبارات JVM لمنطق الهاتف (بحث RTSP/Digest ووكيل السحابة): تحتاج JDK 17+ وملف org.json.
javac -d out -cp json.jar ../app/src/main/java/com/cameraguard/app/{RtspScanner,CloudAgent}.java ScannerTest.java AgentTest.java
java -cp out:json.jar ScannerTest ; java -cp out:json.jar AgentTest
